/**
 * What each tool answers. Every answer carries the source, the scope, the date of the data and
 * the address of the page of the site that shows the same thing. Nothing here writes, and
 * nothing here adds up, compares or ranks: the rows come out as Parliament published them.
 */

import { accentInsensitivePattern, postgrestQuote } from '../lib/text.js';
import { todayInLisbon } from '../services/agenda/agenda.js';
import { officialPetitionUrl } from '../services/petitions/petitions.js';
import { hasPartyRecord, officialUrl, resultLabel, votePath } from '../services/votes/votes.js';
import { LEGISLATURE, LEGISLATURE_LABEL, MAX_ROWS, NO_DATA, SITE_URL, TOOLS } from './catalog.js';
import type { QueryParam, RestGet } from './rest.js';
import { type Arguments, isCalendarDate, validateArguments } from './validate.js';

export interface ToolContext {
  get: RestGet;
  now: Date;
}

/** The arguments were well formed but cannot be answered; the model is told why. */
export class ToolInputError extends Error {}

type Row = Record<string, unknown>;
type Answer = Record<string, unknown>;

const OPEN_DATA_URL = 'https://www.parlamento.pt/Cidadania/Paginas/DadosAbertos.aspx';
const ATTENDANCE_URL = 'https://www.parlamento.pt/DeputadoGP/Paginas/reunioesplenarias.aspx';
const AGENDA_URL = 'https://agenda.parlamento.pt/';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_TEXT = 300;

function openData(dataset: string) {
  return { nome: `Assembleia da República, Dados Abertos: ${dataset}`, url: OPEN_DATA_URL };
}

/** A value as published, or «sem dados» when Parliament's record has none. */
function known(value: unknown): unknown {
  if (value === null || value === undefined) return NO_DATA;
  if (typeof value === 'string') {
    const text = value.trim();
    if (text === '') return NO_DATA;
    return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT - 1)}…` : text;
  }
  if (Array.isArray(value)) return value.length > 0 ? value.slice(0, MAX_ROWS) : NO_DATA;
  return value;
}

/** A count that is only meaningful above zero: an empty table is unknown, not «none». */
function counted(value: unknown): unknown {
  return typeof value === 'number' && value > 0 ? value : NO_DATA;
}

function page(path: string): string {
  return `${SITE_URL}${path}`;
}

/** When the watcher last checked this dataset against Parliament's file. */
async function dataDate(ctx: ToolContext, dataset: string): Promise<string> {
  try {
    const { rows } = await ctx.get<Row>('sync_state', 'last_synced_at', [
      ['dataset', `eq.${dataset}`],
      ['limit', '1'],
    ]);
    const date = rows[0]?.last_synced_at;
    return typeof date === 'string' && date !== '' ? date : NO_DATA;
  } catch {
    return NO_DATA;
  }
}

interface ListQuery {
  table: string;
  select: string;
  params: QueryParam[];
  dataset: string;
}

/** One page of rows, never more than the limit, and whether there is another page after it. */
async function list(ctx: ToolContext, args: Arguments, query: ListQuery) {
  const limit = Math.min(Number(args.limite), MAX_ROWS);
  const pageNumber = Number(args.pagina);
  const [result, date] = await Promise.all([
    ctx.get<Row>(query.table, query.select, [
      ...query.params,
      ['limit', String(limit + 1)],
      ['offset', String((pageNumber - 1) * limit)],
    ]),
    dataDate(ctx, query.dataset),
  ]);
  return {
    rows: result.rows.slice(0, limit),
    missing: result.missing,
    more: result.rows.length > limit,
    pageNumber,
    date,
  };
}

function listAnswer(
  head: Answer,
  found: Awaited<ReturnType<typeof list>>,
  describe: (row: Row) => Answer
): Answer {
  if (found.missing) {
    return {
      ...head,
      data_dos_dados: found.date,
      resultados: NO_DATA,
      nota: 'Este conjunto de dados ainda não está disponível no site: sem dados.',
    };
  }
  return {
    ...head,
    data_dos_dados: found.date,
    pagina: found.pageNumber,
    ha_mais: found.more,
    resultados: found.rows.map(describe),
    ...(found.rows.length === 0 ? { nota: 'Nenhum registo corresponde a este pedido.' } : {}),
  };
}

function searchPattern(text: string | number | undefined): string | null {
  return typeof text === 'string' ? accentInsensitivePattern(text) : null;
}

// Initiatives

const INITIATIVE_COLUMNS =
  'id,external_id,title,number,type,type_desc,status,submitted_at,source_url';
const VOTE_COLUMNS =
  'external_id,voted_at,result,is_unanimous,parties_favor,parties_against,parties_abstain';
const VOTE_NOTE =
  'Posições por grupo parlamentar, como o Parlamento as regista. Não há voto individual de cada deputado.';

function initiativePath(externalId: string): string {
  return `/initiatives/${encodeURIComponent(externalId)}/details`;
}

function describeInitiative(row: Row): Answer {
  const id = String(row.external_id);
  return {
    id,
    titulo: known(row.title),
    tipo: known(row.type_desc ?? row.type),
    numero: known(row.number),
    estado: known(row.status),
    data_de_entrada: known(row.submitted_at),
    url: page(initiativePath(id)),
    url_oficial: typeof row.source_url === 'string' ? row.source_url : officialUrl(id),
  };
}

type VoteRow = Row & {
  external_id: string;
  result: 'approved' | 'rejected';
  is_unanimous: boolean;
  parties_favor: string[] | null;
  parties_against: string[] | null;
  parties_abstain: string[] | null;
};

function describeVote(row: Row): Answer {
  const vote = row as VoteRow;
  const answer: Answer = {
    id: vote.external_id,
    data: known(vote.voted_at),
    resultado:
      vote.result === 'approved' || vote.result === 'rejected' ? resultLabel(vote) : NO_DATA,
    posicoes_por_grupo_parlamentar: hasPartyRecord(vote)
      ? {
          a_favor: (vote.parties_favor ?? []).slice(0, MAX_ROWS),
          contra: (vote.parties_against ?? []).slice(0, MAX_ROWS),
          abstencao: (vote.parties_abstain ?? []).slice(0, MAX_ROWS),
        }
      : NO_DATA,
    url: page(votePath(vote.external_id)),
  };
  const initiative = row.initiatives as Row | null | undefined;
  if (initiative && typeof initiative.external_id === 'string') {
    answer.iniciativa = {
      id: initiative.external_id,
      titulo: known(initiative.title),
      tipo: known(initiative.type),
      numero: known(initiative.number),
      url: page(initiativePath(initiative.external_id)),
    };
  }
  return answer;
}

async function procurarIniciativas(args: Arguments, ctx: ToolContext): Promise<Answer> {
  const pattern = searchPattern(args.texto);
  const found = await list(ctx, args, {
    table: 'initiatives',
    select: INITIATIVE_COLUMNS,
    dataset: 'iniciativas',
    params: [
      ['legislature', `eq.${LEGISLATURE}`],
      ...(pattern ? ([['title', `imatch.${pattern}`]] as QueryParam[]) : []),
      ['order', 'submitted_at.desc.nullslast,created_at.desc,id.asc'],
    ],
  });
  return listAnswer(
    {
      fonte: openData('Iniciativas'),
      ambito: `Iniciativas legislativas da ${LEGISLATURE_LABEL}, da mais recente para a mais antiga.`,
      url: page('/initiatives'),
    },
    found,
    describeInitiative
  );
}

async function obterIniciativa(args: Arguments, ctx: ToolContext): Promise<Answer> {
  const id = String(args.id);
  const [result, date] = await Promise.all([
    ctx.get<Row>(
      'initiatives',
      `${INITIATIVE_COLUMNS},party_votes(${VOTE_COLUMNS}),initiative_authors(deputies(id,name,short_name,parties(acronym)))`,
      [
        UUID.test(id)
          ? ['or', `(id.eq.${postgrestQuote(id)},external_id.eq.${postgrestQuote(id)})`]
          : ['external_id', `eq.${id}`],
        ['legislature', `eq.${LEGISLATURE}`],
        ['party_votes.order', 'voted_at.desc,external_id.asc'],
        ['party_votes.limit', String(MAX_ROWS)],
        ['initiative_authors.limit', String(MAX_ROWS)],
        ['limit', '1'],
      ]
    ),
    dataDate(ctx, 'iniciativas'),
  ]);

  const head = {
    fonte: openData('Iniciativas'),
    ambito: `Uma iniciativa da ${LEGISLATURE_LABEL}, com as votações registadas por grupo parlamentar.`,
    data_dos_dados: date,
  };
  const row = result.rows[0];
  if (!row) {
    return {
      ...head,
      url: page('/initiatives'),
      iniciativa: NO_DATA,
      nota: `Não há nenhuma iniciativa com este id na ${LEGISLATURE_LABEL}.`,
    };
  }

  const described = describeInitiative(row);
  const votes = Array.isArray(row.party_votes) ? (row.party_votes as Row[]) : [];
  const authors = Array.isArray(row.initiative_authors) ? (row.initiative_authors as Row[]) : [];
  const signatories = authors
    .map((author) => author.deputies as Row | null)
    .filter((deputy): deputy is Row => !!deputy && typeof deputy.id === 'string')
    .map((deputy) => ({
      id: deputy.id,
      nome: known(deputy.short_name ?? deputy.name),
      grupo_parlamentar: known((deputy.parties as Row | null)?.acronym),
      url: page(`/deputado/${deputy.id}`),
    }));

  return {
    ...head,
    url: described.url,
    iniciativa: described,
    deputados_que_assinam: signatories.length > 0 ? signatories : NO_DATA,
    votacoes: votes.length > 0 ? votes.map(describeVote) : NO_DATA,
    nota: `${VOTE_NOTE} Cada lista traz no máximo ${MAX_ROWS} registos; a página tem todos.`,
  };
}

// Votes

const VOTE_INITIATIVE = 'initiatives!inner(external_id,number,type,title)';

function voteHead() {
  return {
    fonte: openData('Iniciativas (votações)'),
    ambito: `Votações em plenário da ${LEGISLATURE_LABEL}, registadas por grupo parlamentar.`,
  };
}

async function procurarVotacoes(args: Arguments, ctx: ToolContext): Promise<Answer> {
  const pattern = searchPattern(args.texto);
  const day = typeof args.data === 'string' ? args.data : null;
  if (day && !isCalendarDate(day)) throw new ToolInputError('«data»: não é um dia do calendário.');

  const found = await list(ctx, args, {
    table: 'party_votes',
    select: `${VOTE_COLUMNS},${VOTE_INITIATIVE}`,
    dataset: 'iniciativas',
    params: [
      ['initiatives.legislature', `eq.${LEGISLATURE}`],
      ...(pattern ? ([['initiatives.title', `imatch.${pattern}`]] as QueryParam[]) : []),
      ...(day ? ([['voted_at', `eq.${day}`]] as QueryParam[]) : []),
      ['order', 'voted_at.desc,initiative_id.asc,external_id.asc'],
    ],
  });
  return {
    ...listAnswer({ ...voteHead(), url: page('/votacoes') }, found, describeVote),
    regra: VOTE_NOTE,
  };
}

async function obterVotacao(args: Arguments, ctx: ToolContext): Promise<Answer> {
  const id = String(args.id);
  const [result, date] = await Promise.all([
    ctx.get<Row>('party_votes', `${VOTE_COLUMNS},${VOTE_INITIATIVE}`, [
      ['external_id', `eq.${id}`],
      ['initiatives.legislature', `eq.${LEGISLATURE}`],
      ['limit', '1'],
    ]),
    dataDate(ctx, 'iniciativas'),
  ]);
  const head = { ...voteHead(), data_dos_dados: date };
  const row = result.rows[0];
  if (!row) {
    return {
      ...head,
      url: page('/votacoes'),
      votacao: NO_DATA,
      nota: `Não há nenhuma votação com este id na ${LEGISLATURE_LABEL}.`,
    };
  }
  return { ...head, url: page(votePath(id)), votacao: describeVote(row), regra: VOTE_NOTE };
}

// Deputies. Only the columns named here are ever requested: the view also holds the birth
// date and the old score, grade and rank columns, and none of them leaves the database.

const DEPUTY_LIST_COLUMNS = 'id,name,short_name,party_acronym,district_name';
const DEPUTY_COLUMNS =
  'id,name,short_name,party_acronym,party_name,district_name,is_active,mandate_start,mandate_end,meetings_attended,meetings_total,deputy_source_url';

function deputyHead() {
  return {
    fonte: openData('Informação Base'),
    ambito: `Deputados da ${LEGISLATURE_LABEL}: dados parlamentares públicos. Sem data de nascimento, contactos ou família, e sem votos individuais, que o Parlamento não publica.`,
  };
}

async function procurarDeputados(args: Arguments, ctx: ToolContext): Promise<Answer> {
  const name = searchPattern(args.nome);
  const district = searchPattern(args.circulo);
  const group = searchPattern(args.grupo);
  const found = await list(ctx, args, {
    table: 'deputy_details',
    select: DEPUTY_LIST_COLUMNS,
    dataset: 'informacao_base',
    params: [
      ['is_active', 'eq.true'],
      ['legislature', `eq.${LEGISLATURE}`],
      ...(name
        ? ([
            [
              'or',
              `(name.imatch.${postgrestQuote(name)},short_name.imatch.${postgrestQuote(name)})`,
            ],
          ] as QueryParam[])
        : []),
      ...(district ? ([['district_name', `imatch.${district}`]] as QueryParam[]) : []),
      ...(group ? ([['party_acronym', `imatch.^${group}$`]] as QueryParam[]) : []),
      ['order', 'short_name.asc,id.asc'],
    ],
  });
  return listAnswer(
    {
      ...deputyHead(),
      ordem: 'Deputados em funções, por ordem alfabética do nome.',
      url: page('/lista'),
    },
    found,
    (row) => ({
      id: row.id,
      nome: known(row.short_name ?? row.name),
      nome_completo: known(row.name),
      grupo_parlamentar: known(row.party_acronym),
      circulo: known(row.district_name),
      url: page(`/deputado/${row.id}`),
    })
  );
}

function describeAttendance(row: Row): unknown {
  const total = row.meetings_total;
  const attended = row.meetings_attended;
  if (typeof total !== 'number' || total <= 0 || typeof attended !== 'number') return NO_DATA;
  return {
    reunioes_plenarias_com_presenca: attended,
    reunioes_plenarias_registadas: total,
    ambito: `Só reuniões plenárias da ${LEGISLATURE_LABEL}. Conta como presença o que o Parlamento regista como presença, incluindo noutro órgão ou em missão parlamentar. Não inclui comissões.`,
    fonte: { nome: 'Assembleia da República, Reuniões Plenárias', url: ATTENDANCE_URL },
  };
}

async function obterDeputado(args: Arguments, ctx: ToolContext): Promise<Answer> {
  const id = String(args.id).toLowerCase();
  const [result, date] = await Promise.all([
    ctx.get<Row>('deputy_details', DEPUTY_COLUMNS, [
      ['id', `eq.${id}`],
      ['legislature', `eq.${LEGISLATURE}`],
      ['limit', '1'],
    ]),
    dataDate(ctx, 'informacao_base'),
  ]);
  const head = { ...deputyHead(), data_dos_dados: date };
  const row = result.rows[0];
  if (!row) {
    return {
      ...head,
      url: page('/lista'),
      deputado: NO_DATA,
      nota: `Não há nenhum deputado com este id na ${LEGISLATURE_LABEL}.`,
    };
  }
  return {
    ...head,
    url: page(`/deputado/${row.id}`),
    deputado: {
      id: row.id,
      nome: known(row.short_name ?? row.name),
      nome_completo: known(row.name),
      grupo_parlamentar: known(row.party_acronym),
      nome_do_partido: known(row.party_name),
      circulo: known(row.district_name),
      em_funcoes: typeof row.is_active === 'boolean' ? row.is_active : NO_DATA,
      mandato: { inicio: known(row.mandate_start), fim: known(row.mandate_end) },
      presencas_em_plenario: describeAttendance(row),
      url_oficial: known(row.deputy_source_url),
    },
  };
}

// Agenda

const AGENDA_COLUMNS =
  'external_id,event_date,end_date,start_time,end_time,all_day,title,subtitle,event_type,committee,location,official_url,summary_excerpt';
const EVENT_TYPE: Record<string, string> = {
  plenary: 'Plenário',
  committee: 'Comissão',
  other: 'Outro',
};

async function agenda(args: Arguments, ctx: ToolContext): Promise<Answer> {
  const from = typeof args.desde === 'string' ? args.desde : todayInLisbon(ctx.now);
  const until = typeof args.ate === 'string' ? args.ate : null;
  if (!isCalendarDate(from)) throw new ToolInputError('«desde»: não é um dia do calendário.');
  if (until && !isCalendarDate(until)) {
    throw new ToolInputError('«ate»: não é um dia do calendário.');
  }
  if (until && until < from) throw new ToolInputError('«ate» não pode ser anterior a «desde».');

  const found = await list(ctx, args, {
    table: 'agenda_events',
    select: AGENDA_COLUMNS,
    dataset: 'agenda',
    params: [
      ['event_date', `gte.${from}`],
      ...(until ? ([['event_date', `lte.${until}`]] as QueryParam[]) : []),
      [
        'order',
        'event_date.asc,plenary_sort.asc,start_time.asc.nullslast,order_value.asc,external_id.asc',
      ],
    ],
  });
  return listAnswer(
    {
      fonte: { nome: 'Assembleia da República, Agenda Parlamentar', url: AGENDA_URL },
      ambito: `Eventos da agenda do Parlamento (${LEGISLATURE_LABEL}) ${until ? `de ${from} a ${until}` : `a partir de ${from}`}, do mais próximo para o mais distante. Horas de Lisboa.`,
      url: page('/agenda'),
    },
    found,
    (row) => ({
      id: row.external_id,
      dia: known(row.event_date),
      ate_ao_dia: known(row.end_date),
      hora_de_inicio: row.all_day === true ? 'todo o dia' : known(row.start_time),
      hora_de_fim: row.all_day === true ? 'todo o dia' : known(row.end_time),
      titulo: known(row.title),
      subtitulo: known(row.subtitle),
      tipo: EVENT_TYPE[String(row.event_type)] ?? NO_DATA,
      comissao: known(row.committee),
      local: known(row.location),
      resumo: known(row.summary_excerpt),
      url_oficial: typeof row.official_url === 'string' ? row.official_url : AGENDA_URL,
    })
  );
}

// Decrees

const DIPLOMA_COLUMNS =
  'external_id,type,number,civil_year,title,text_url,is_published_dr,published_at,dr_number,dr_url,activity_date';

async function diplomas(args: Arguments, ctx: ToolContext): Promise<Answer> {
  const state: QueryParam[] =
    args.estado === 'publicado'
      ? [['is_published_dr', 'eq.true']]
      : args.estado === 'por_publicar'
        ? [
            ['is_published_dr', 'eq.false'],
            ['type', 'neq.Deliberação'],
          ]
        : [];
  const found = await list(ctx, args, {
    table: 'diplomas',
    select: DIPLOMA_COLUMNS,
    dataset: 'diplomas',
    params: [
      ['legislature', `eq.${LEGISLATURE}`],
      ['superseded_by_external_id', 'is.null'],
      ...state,
      ['order', 'activity_date.desc.nullslast,external_id.desc'],
    ],
  });
  return listAnswer(
    {
      fonte: openData('Diplomas Aprovados'),
      ambito: `Diplomas aprovados pela Assembleia na ${LEGISLATURE_LABEL}, do mais recente para o mais antigo.`,
      url: page('/diplomas'),
    },
    found,
    (row) => ({
      id: row.external_id,
      tipo: known(row.type),
      numero: known(row.number),
      ano: known(row.civil_year),
      titulo: known(row.title),
      data: known(row.activity_date),
      publicacao_em_diario_da_republica:
        row.is_published_dr === true
          ? { data: known(row.published_at), numero: known(row.dr_number), url: known(row.dr_url) }
          : row.is_published_dr === false
            ? 'sem publicação registada'
            : NO_DATA,
      url_do_texto: known(row.text_url),
      url: page(`/diplomas/${encodeURIComponent(String(row.external_id))}`),
    })
  );
}

// Written questions to the Government

const QUESTION_COLUMNS =
  'external_id,number,subject,sent_at,entity_name,deadline_date,answered_at,answer_url,first_author_name,first_author_group,author_count,author_groups,official_url';

async function perguntasAoGoverno(args: Arguments, ctx: ToolContext): Promise<Answer> {
  const words = typeof args.texto === 'string' ? args.texto.split(/\s+/).filter(Boolean) : [];
  const found = await list(ctx, args, {
    table: 'government_question_list_items',
    select: QUESTION_COLUMNS,
    dataset: 'requerimentos',
    params: [
      ['legislature', `eq.${LEGISLATURE}`],
      ...words.map(
        (word) => ['search_text', `imatch.${accentInsensitivePattern(word)}`] as QueryParam
      ),
      ['order', 'sent_at.desc,id.asc'],
    ],
  });
  return listAnswer(
    {
      fonte: openData('Perguntas e Requerimentos'),
      ambito: `Perguntas escritas dos deputados ao Governo na ${LEGISLATURE_LABEL}, uma linha por destinatário, da mais recente para a mais antiga.`,
      url: page('/perguntas'),
    },
    found,
    (row) => ({
      id: row.external_id,
      numero: known(row.number),
      assunto: known(row.subject),
      destinatario: known(row.entity_name),
      enviada_em: known(row.sent_at),
      prazo_de_resposta: known(row.deadline_date),
      respondida_em: row.answered_at ? row.answered_at : 'sem resposta registada',
      url_da_resposta: known(row.answer_url),
      primeiro_autor: known(row.first_author_name),
      grupo_do_primeiro_autor: known(row.first_author_group),
      numero_de_autores: known(row.author_count),
      grupos_dos_autores: known(row.author_groups),
      url_oficial: known(row.official_url),
    })
  );
}

// Petitions. The name of the person who delivered one is never requested.

const PETITION_COLUMNS = 'external_id,number,session,subject,status,entered_at,signatures';

async function peticoes(args: Arguments, ctx: ToolContext): Promise<Answer> {
  const pattern = searchPattern(args.texto);
  const found = await list(ctx, args, {
    table: 'petitions',
    select: PETITION_COLUMNS,
    dataset: 'peticoes',
    params: [
      ['legislature', `eq.${LEGISLATURE}`],
      ...(pattern ? ([['subject', `imatch.${pattern}`]] as QueryParam[]) : []),
      ['order', 'entered_at.desc.nullslast,external_id.desc'],
    ],
  });
  return listAnswer(
    {
      fonte: openData('Petições'),
      ambito: `Petições entregues à Assembleia na ${LEGISLATURE_LABEL}, da mais recente para a mais antiga.`,
      url: page('/peticoes'),
    },
    found,
    (row) => {
      const id = String(row.external_id);
      return {
        id,
        numero: known(row.number),
        assunto: known(row.subject),
        estado: known(row.status),
        data_de_entrada: known(row.entered_at),
        assinaturas: known(row.signatures),
        url: page(`/peticoes/${encodeURIComponent(id)}`),
        url_oficial: officialPetitionUrl(id),
      };
    }
  );
}

// State of the data

const SUMMARY_COLUMNS =
  'active_deputies_total,parties_total,districts_total,initiatives_total,party_votes_total,plenary_meetings_total,latest_attendance_at,deputies_without_attendance,initiatives_without_votes,votes_without_party_detail';

async function estadoDosDados(_args: Arguments, ctx: ToolContext): Promise<Answer> {
  const [sync, summary] = await Promise.all([
    ctx.get<Row>('sync_state', 'dataset,last_synced_at,last_changed_at', [
      ['order', 'dataset.asc'],
      ['limit', String(MAX_ROWS)],
    ]),
    ctx.get<Row>('data_status_summary', SUMMARY_COLUMNS, [['limit', '1']]),
  ]);
  const totals = summary.rows[0];
  const dates = sync.rows
    .map((row) => row.last_synced_at)
    .filter((date): date is string => typeof date === 'string')
    .sort();

  return {
    fonte: openData('todos os conjuntos que o site usa'),
    ambito: `O que o site guarda da ${LEGISLATURE_LABEL} e quando cada conjunto foi verificado pela última vez.`,
    data_dos_dados: dates[dates.length - 1] ?? NO_DATA,
    url: page('/dados'),
    conjuntos:
      sync.rows.length > 0
        ? sync.rows.map((row) => ({
            conjunto: known(row.dataset),
            verificado_em: known(row.last_synced_at),
            alterado_em: known(row.last_changed_at),
          }))
        : NO_DATA,
    registos: totals
      ? {
          deputados_em_funcoes: counted(totals.active_deputies_total),
          partidos: counted(totals.parties_total),
          circulos_eleitorais: counted(totals.districts_total),
          iniciativas: counted(totals.initiatives_total),
          votacoes: counted(totals.party_votes_total),
          reunioes_plenarias: counted(totals.plenary_meetings_total),
          ultima_reuniao_com_presencas: known(totals.latest_attendance_at),
        }
      : NO_DATA,
    o_que_falta: totals
      ? {
          deputados_sem_presencas: known(totals.deputies_without_attendance),
          iniciativas_sem_votacao: known(totals.initiatives_without_votes),
          votacoes_sem_posicao_por_grupo: known(totals.votes_without_party_detail),
        }
      : NO_DATA,
  };
}

type Handler = (args: Arguments, ctx: ToolContext) => Promise<Answer>;

const HANDLERS: Record<string, Handler> = {
  procurar_iniciativas: procurarIniciativas,
  obter_iniciativa: obterIniciativa,
  procurar_votacoes: procurarVotacoes,
  obter_votacao: obterVotacao,
  procurar_deputados: procurarDeputados,
  obter_deputado: obterDeputado,
  agenda,
  diplomas,
  perguntas_ao_governo: perguntasAoGoverno,
  peticoes,
  estado_dos_dados: estadoDosDados,
};

export function isKnownTool(name: string): boolean {
  return Object.keys(HANDLERS).includes(name);
}

export type ToolOutcome = { ok: true; answer: Answer } | { ok: false; errors: string[] };

/** Validates the arguments against the published schema, then answers. */
export async function callTool(
  name: string,
  input: unknown,
  ctx: ToolContext
): Promise<ToolOutcome> {
  const definition = TOOLS.find((tool) => tool.name === name);
  if (!definition || !isKnownTool(name)) return { ok: false, errors: ['Ferramenta desconhecida.'] };

  const checked = validateArguments(definition.inputSchema, input ?? {});
  if (!checked.ok) return checked;

  try {
    return { ok: true, answer: await HANDLERS[name](checked.value, ctx) };
  } catch (error) {
    if (error instanceof ToolInputError) return { ok: false, errors: [error.message] };
    throw error;
  }
}
