import { CURRENT_LEGISLATURE, CURRENT_LEGISLATURE_ROMAN } from 'shared';
import { describe, expect, it } from 'vitest';
import { LEGISLATURE, LEGISLATURE_LABEL, MAX_ROWS, SITE_URL, TOOLS } from './catalog';
import { createRestGet } from './rest';
import { DEPUTY_ID, fakeRest, ROWS, SYNCED_AT, TEST_ENV } from './testData';
import { callTool } from './tools';

const NOW = new Date('2026-12-30T12:00:00Z');

async function call(name: string, args: unknown = {}, rest = fakeRest()) {
  const outcome = await callTool(name, args, {
    get: createRestGet(TEST_ENV, rest.fetch),
    now: NOW,
  });
  return { outcome, rest };
}

async function answerOf(name: string, args: unknown = {}, rest = fakeRest()) {
  const { outcome } = await call(name, args, rest);
  if (!outcome.ok) throw new Error(outcome.errors.join(' '));
  // biome-ignore lint/suspicious/noExplicitAny: the tests read into answers of many shapes
  return outcome.answer as any;
}

/** Enough rows to fill more than one page of any size. */
function many(table: string, count = 40) {
  return { ...ROWS, [table]: Array.from({ length: count }, () => ROWS[table][0]) };
}

describe('the catalogue', () => {
  it('names the legislature the rest of the project names', () => {
    expect(LEGISLATURE).toBe(CURRENT_LEGISLATURE);
    expect(LEGISLATURE_LABEL).toBe(`${CURRENT_LEGISLATURE_ROMAN} Legislatura`);
  });

  it('tells the model, in every tool, not to score and to say «sem dados»', () => {
    expect(TOOLS).toHaveLength(11);
    for (const tool of TOOLS) {
      expect(tool.description).toContain('Não calcules notas, pontuações, classificações');
      expect(tool.description).toContain('nunca atribuas um voto a um deputado');
      expect(tool.description).toContain('«sem dados»');
      expect(tool.annotations.readOnlyHint).toBe(true);
      expect(tool.inputSchema.additionalProperties).toBe(false);
    }
  });

  it('never lets a tool ask for more than 30 rows', () => {
    for (const tool of TOOLS) {
      const limit = tool.inputSchema.properties.limite;
      if (limit?.type === 'integer') expect(limit.maximum).toBe(MAX_ROWS);
    }
    expect(MAX_ROWS).toBe(30);
  });
});

describe('every tool', () => {
  const examples: [string, unknown][] = [
    ['procurar_iniciativas', { texto: 'habitação' }],
    ['obter_iniciativa', { id: '900001' }],
    ['procurar_votacoes', { texto: 'habitação' }],
    ['obter_votacao', { id: '700001' }],
    ['procurar_deputados', { circulo: 'Braga' }],
    ['obter_deputado', { id: DEPUTY_ID }],
    ['agenda', {}],
    ['diplomas', {}],
    ['perguntas_ao_governo', { texto: 'tempos de espera' }],
    ['peticoes', { texto: 'estrada' }],
    ['estado_dos_dados', {}],
  ];

  it('has an example here', () => {
    expect(examples.map(([name]) => name)).toEqual(TOOLS.map((tool) => tool.name));
  });

  it.each(examples)('%s gives the source, the scope, the date and the page', async (name, args) => {
    const answer = await answerOf(name, args);
    expect(answer.fonte.nome).toContain('Assembleia da República');
    expect(answer.fonte.url).toMatch(/^https:\/\/(www|agenda)\.parlamento\.pt\//);
    expect(answer.ambito).toContain('XVII Legislatura');
    expect(answer.data_dos_dados).toBe(SYNCED_AT);
    expect(answer.url.startsWith(`${SITE_URL}/`)).toBe(true);
  });

  it.each(examples)('%s only reads, with the public key', async (name, args) => {
    const { rest } = await call(name, args);
    expect(rest.calls.length).toBeGreaterThan(0);
    for (const request of rest.calls) {
      expect(request.method).toBe('GET');
      expect(request.url.origin).toBe('https://example.supabase.co');
      expect(request.url.pathname.startsWith('/rest/v1/')).toBe(true);
      expect(request.headers.apikey).toBe('public-test-key');
      expect(request.url.searchParams.get('select')).not.toContain('*');
    }
  });

  it.each(examples)('%s says «sem dados» when its table is not there yet', async (name, args) => {
    const answer = await answerOf(name, args, fakeRest({}));
    expect(answer.data_dos_dados).toBe('sem dados');
    expect(JSON.stringify(answer)).toContain('sem dados');
    expect(JSON.stringify(answer)).not.toMatch(/:0[,}]/);
  });

  it.each(
    examples.filter(([name]) => !name.startsWith('obter_') && name !== 'estado_dos_dados')
  )('%s never returns more than the limit, and says there is more', async (name) => {
    const table = {
      procurar_iniciativas: 'initiatives',
      procurar_votacoes: 'party_votes',
      procurar_deputados: 'deputy_details',
      agenda: 'agenda_events',
      diplomas: 'diplomas',
      perguntas_ao_governo: 'government_question_list_items',
      peticoes: 'petitions',
    }[name] as string;

    const rest = fakeRest(many(table));
    const full = await answerOf(name, { limite: 30, pagina: 2 }, rest);
    expect(full.resultados).toHaveLength(30);
    expect(full.ha_mais).toBe(true);
    expect(full.pagina).toBe(2);
    expect(rest.to(table).searchParams.get('limit')).toBe('31');
    expect(rest.to(table).searchParams.get('offset')).toBe('30');

    const { outcome } = await call(name, { limite: 31 });
    expect(outcome).toEqual({ ok: false, errors: ['«limite»: tem de estar entre 1 e 30.'] });

    const byDefault = await answerOf(name, {}, fakeRest(many(table)));
    expect(byDefault.resultados).toHaveLength(10);
  });

  it('refuses a tool that does not exist', async () => {
    const { outcome, rest } = await call('apagar_tudo');
    expect(outcome.ok).toBe(false);
    expect(rest.calls).toHaveLength(0);
  });
});

describe('procurar_iniciativas', () => {
  it('searches the title with or without accents, in the current legislature', async () => {
    const { rest } = await call('procurar_iniciativas', { texto: 'habitacao' });
    const query = rest.to('initiatives').searchParams;
    expect(query.get('legislature')).toBe('eq.17');
    expect(query.get('title')).toBe('imatch.h[aáàâã]b[ií]t[aáàâã][cç][aáàâã][oóòôõ]');
    expect(query.get('order')).toBe('submitted_at.desc.nullslast,created_at.desc,id.asc');
  });

  it('describes an initiative and links to its page and to Parliament', async () => {
    const answer = await answerOf('procurar_iniciativas');
    expect(answer.resultados[0]).toEqual({
      id: '900001',
      titulo: 'Aprova medidas de exemplo para a habitação',
      tipo: 'Projeto de Lei',
      numero: '12',
      estado: 'Votação na generalidade',
      data_de_entrada: '2026-10-02T00:00:00+00:00',
      url: `${SITE_URL}/initiatives/900001/details`,
      url_oficial:
        'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=900001',
    });
  });

  it('says so when nothing matches, without calling it missing data', async () => {
    const answer = await answerOf(
      'procurar_iniciativas',
      {},
      fakeRest({ ...ROWS, initiatives: [] })
    );
    expect(answer.resultados).toEqual([]);
    expect(answer.nota).toBe('Nenhum registo corresponde a este pedido.');
  });

  it('cuts a text that is too long', async () => {
    const long = { ...(ROWS.initiatives[0] as object), title: 'a'.repeat(900) };
    const answer = await answerOf(
      'procurar_iniciativas',
      {},
      fakeRest({ ...ROWS, initiatives: [long] })
    );
    expect(answer.resultados[0].titulo).toHaveLength(300);
  });
});

describe('obter_iniciativa', () => {
  it('brings the votes with the position of each parliamentary group', async () => {
    const answer = await answerOf('obter_iniciativa', { id: '900001' });
    expect(answer.url).toBe(`${SITE_URL}/initiatives/900001/details`);
    expect(answer.votacoes[0]).toEqual({
      id: '700001',
      data: '2026-11-20',
      resultado: 'Aprovado',
      posicoes_por_grupo_parlamentar: {
        a_favor: ['AAA', 'BBB'],
        contra: ['CCC'],
        abstencao: ['DDD'],
      },
      url: `${SITE_URL}/votacoes/700001`,
    });
    expect(answer.votacoes[1].posicoes_por_grupo_parlamentar).toBe('sem dados');
    expect(answer.deputados_que_assinam).toEqual([
      {
        id: DEPUTY_ID,
        nome: 'Ana Exemplo',
        grupo_parlamentar: 'AAA',
        url: `${SITE_URL}/deputado/${DEPUTY_ID}`,
      },
    ]);
    expect(answer.nota).toContain('Não há voto individual de cada deputado');
  });

  it('looks it up by the official identifier, and quotes an internal one', async () => {
    const official = await call('obter_iniciativa', { id: '900001' });
    expect(official.rest.to('initiatives').searchParams.get('external_id')).toBe('eq.900001');

    const internal = await call('obter_iniciativa', { id: DEPUTY_ID });
    expect(internal.rest.to('initiatives').searchParams.get('or')).toBe(
      `(id.eq."${DEPUTY_ID}",external_id.eq."${DEPUTY_ID}")`
    );
  });

  it('says «sem dados» for an initiative that is not there', async () => {
    const answer = await answerOf(
      'obter_iniciativa',
      { id: '1' },
      fakeRest({ ...ROWS, initiatives: [] })
    );
    expect(answer.iniciativa).toBe('sem dados');
  });

  it('refuses an identifier that could change the query', async () => {
    const { outcome, rest } = await call('obter_iniciativa', { id: '1)&select=*' });
    expect(outcome.ok).toBe(false);
    expect(rest.calls).toHaveLength(0);
  });
});

describe('procurar_votacoes and obter_votacao', () => {
  it('filters by the title of the initiative and by the day', async () => {
    const { rest } = await call('procurar_votacoes', { texto: 'lei', data: '2026-11-20' });
    const query = rest.to('party_votes').searchParams;
    expect(query.get('select')).toContain('initiatives!inner(external_id,number,type,title)');
    expect(query.get('initiatives.title')).toBe('imatch.l[eéèê][ií]');
    expect(query.get('initiatives.legislature')).toBe('eq.17');
    expect(query.get('voted_at')).toBe('eq.2026-11-20');
    expect(query.get('order')).toBe('voted_at.desc,initiative_id.asc,external_id.asc');
  });

  it('refuses a day that is not in the calendar', async () => {
    const wrongFormat = await call('procurar_votacoes', { data: '20/11/2026' });
    expect(wrongFormat.outcome.ok).toBe(false);
    const noSuchDay = await call('procurar_votacoes', { data: '2026-02-30' });
    expect(noSuchDay.outcome).toEqual({
      ok: false,
      errors: ['«data»: não é um dia do calendário.'],
    });
    expect(noSuchDay.rest.calls).toHaveLength(0);
  });

  it('gives a vote by parliamentary group and never by deputy', async () => {
    const answer = await answerOf('obter_votacao', { id: '700001' });
    expect(answer.url).toBe(`${SITE_URL}/votacoes/700001`);
    expect(answer.votacao.resultado).toBe('Aprovado');
    expect(answer.votacao.posicoes_por_grupo_parlamentar).toEqual({
      a_favor: ['AAA', 'BBB'],
      contra: ['CCC'],
      abstencao: ['DDD'],
    });
    expect(answer.votacao.iniciativa.url).toBe(`${SITE_URL}/initiatives/900001/details`);
    expect(answer.regra).toContain('Não há voto individual de cada deputado');
    expect(JSON.stringify(answer)).not.toMatch(/deputado_id|voto_do_deputado/);
  });

  it('says «sem dados», not empty lists, when only the result was published', async () => {
    const rows = { ...ROWS, party_votes: [ROWS.party_votes[1]] };
    const answer = await answerOf('obter_votacao', { id: '700002' }, fakeRest(rows));
    expect(answer.votacao.resultado).toBe('Rejeitado');
    expect(answer.votacao.posicoes_por_grupo_parlamentar).toBe('sem dados');
  });

  it('says «sem dados» for a vote that is not there', async () => {
    const answer = await answerOf(
      'obter_votacao',
      { id: '1' },
      fakeRest({ ...ROWS, party_votes: [] })
    );
    expect(answer.votacao).toBe('sem dados');
  });
});

describe('procurar_deputados and obter_deputado', () => {
  const PRIVATE = ['birth_date', 'work_score', 'grade', 'national_rank', 'district_rank'];

  it('never asks the database for the birth date or the old scores', async () => {
    for (const [name, args] of [
      ['procurar_deputados', { nome: 'ana' }],
      ['obter_deputado', { id: DEPUTY_ID }],
    ] as const) {
      const { rest } = await call(name, args);
      const columns = rest.to('deputy_details').searchParams.get('select')?.split(',') ?? [];
      expect(columns.length).toBeGreaterThan(0);
      for (const column of [...PRIVATE, '*', 'email', 'phone']) {
        expect(columns).not.toContain(column);
      }
    }
  });

  it('never lets them out, even if the database sends them', async () => {
    const list = JSON.stringify(await answerOf('procurar_deputados'));
    const one = JSON.stringify(await answerOf('obter_deputado', { id: DEPUTY_ID }));
    for (const text of [list, one]) {
      expect(text).not.toContain('birth_date');
      expect(text).not.toContain('1970-01-01');
      expect(text).not.toMatch(/nascimento":|work_score|grade|rank|"nota"|pontua/);
    }
  });

  it('lists deputies in office in alphabetical order and says so', async () => {
    const { rest } = await call('procurar_deputados', {
      nome: 'ana',
      circulo: 'Braga',
      grupo: 'aaa',
    });
    const query = rest.to('deputy_details').searchParams;
    expect(query.get('is_active')).toBe('eq.true');
    expect(query.get('order')).toBe('short_name.asc,id.asc');
    expect(query.get('or')).toBe(
      '(name.imatch."[aáàâã]n[aáàâã]",short_name.imatch."[aáàâã]n[aáàâã]")'
    );
    expect(query.get('district_name')).toBe('imatch.br[aáàâã]g[aáàâã]');
    expect(query.get('party_acronym')).toBe('imatch.^[aáàâã][aáàâã][aáàâã]$');

    const answer = await answerOf('procurar_deputados');
    expect(answer.ordem).toBe('Deputados em funções, por ordem alfabética do nome.');
    expect(answer.resultados[0]).toEqual({
      id: DEPUTY_ID,
      nome: 'Ana Exemplo',
      nome_completo: 'Ana Maria Exemplo',
      grupo_parlamentar: 'AAA',
      circulo: 'Braga',
      url: `${SITE_URL}/deputado/${DEPUTY_ID}`,
    });
  });

  it('gives attendance as counts, with its scope and no percentage', async () => {
    const answer = await answerOf('obter_deputado', { id: DEPUTY_ID });
    expect(answer.url).toBe(`${SITE_URL}/deputado/${DEPUTY_ID}`);
    expect(answer.deputado.mandato).toEqual({ inicio: '2026-06-03', fim: 'sem dados' });
    expect(answer.deputado.presencas_em_plenario.reunioes_plenarias_com_presenca).toBe(41);
    expect(answer.deputado.presencas_em_plenario.reunioes_plenarias_registadas).toBe(45);
    expect(answer.deputado.presencas_em_plenario.ambito).toContain('Só reuniões plenárias');
    expect(JSON.stringify(answer)).not.toContain('%');
  });

  it('says «sem dados», never zero, when there is no attendance record', async () => {
    const row = { ...(ROWS.deputy_details[0] as object), meetings_attended: 0, meetings_total: 0 };
    const answer = await answerOf(
      'obter_deputado',
      { id: DEPUTY_ID },
      fakeRest({ ...ROWS, deputy_details: [row] })
    );
    expect(answer.deputado.presencas_em_plenario).toBe('sem dados');
  });

  it('takes only an identifier as the site writes it', async () => {
    const { outcome, rest } = await call('obter_deputado', { id: 'Ana Exemplo' });
    expect(outcome.ok).toBe(false);
    expect(rest.calls).toHaveLength(0);
  });
});

describe('agenda', () => {
  it('starts today in Lisbon when no day is given', async () => {
    const { rest } = await call('agenda');
    const query = rest.to('agenda_events').searchParams;
    expect(query.getAll('event_date')).toEqual(['gte.2026-12-30']);
    expect(query.get('order')).toBe(
      'event_date.asc,plenary_sort.asc,start_time.asc.nullslast,order_value.asc,external_id.asc'
    );
  });

  it('takes a first and a last day', async () => {
    const { rest } = await call('agenda', { desde: '2026-12-01', ate: '2026-12-07' });
    expect(rest.to('agenda_events').searchParams.getAll('event_date')).toEqual([
      'gte.2026-12-01',
      'lte.2026-12-07',
    ]);
  });

  it('refuses days in the wrong order', async () => {
    const { outcome } = await call('agenda', { desde: '2026-12-07', ate: '2026-12-01' });
    expect(outcome).toEqual({ ok: false, errors: ['«ate» não pode ser anterior a «desde».'] });
  });

  it('describes an event', async () => {
    const answer = await answerOf('agenda');
    expect(answer.url).toBe(`${SITE_URL}/agenda`);
    expect(answer.resultados[0]).toMatchObject({
      id: 5001,
      dia: '2026-12-30',
      hora_de_inicio: '15:00:00',
      hora_de_fim: 'sem dados',
      titulo: 'Reunião Plenária',
      tipo: 'Plenário',
      comissao: 'sem dados',
      url_oficial: 'https://agenda.parlamento.pt/',
    });
  });
});

describe('diplomas', () => {
  it('leaves out superseded versions and filters by publication as the site does', async () => {
    const all = await call('diplomas');
    expect(all.rest.to('diplomas').searchParams.get('superseded_by_external_id')).toBe('is.null');
    expect(all.rest.to('diplomas').searchParams.get('is_published_dr')).toBeNull();

    const published = await call('diplomas', { estado: 'publicado' });
    expect(published.rest.to('diplomas').searchParams.get('is_published_dr')).toBe('eq.true');

    const pending = await call('diplomas', { estado: 'por_publicar' });
    expect(pending.rest.to('diplomas').searchParams.get('is_published_dr')).toBe('eq.false');
    expect(pending.rest.to('diplomas').searchParams.get('type')).toBe('neq.Deliberação');
  });

  it('gives the publication when there is one', async () => {
    const answer = await answerOf('diplomas');
    expect(answer.resultados[0].publicacao_em_diario_da_republica).toEqual({
      data: '2026-12-01',
      numero: '233',
      url: 'https://diariodarepublica.pt/dr/detalhe/lei/40-2026-000000',
    });
    expect(answer.resultados[0].url).toBe(`${SITE_URL}/diplomas/300001`);
    expect(answer.resultados[1].publicacao_em_diario_da_republica).toBe('sem publicação registada');
    expect(answer.resultados[1].url_do_texto).toBe('sem dados');
  });
});

describe('perguntas_ao_governo', () => {
  it('looks for every word, in any order', async () => {
    const { rest } = await call('perguntas_ao_governo', { texto: 'tempos espera' });
    const query = rest.to('government_question_list_items').searchParams;
    expect(query.getAll('search_text')).toEqual([
      'imatch.t[eéèê]mp[oóòôõ]s',
      'imatch.[eéèê]sp[eéèê]r[aáàâã]',
    ]);
    expect(query.get('order')).toBe('sent_at.desc,id.asc');
  });

  it('does not invent an answer date', async () => {
    const answer = await answerOf('perguntas_ao_governo');
    expect(answer.url).toBe(`${SITE_URL}/perguntas`);
    expect(answer.resultados[0]).toMatchObject({
      id: '187797',
      destinatario: 'Ministério de Exemplo',
      prazo_de_resposta: '2026-12-03',
      respondida_em: 'sem resposta registada',
      url_da_resposta: 'sem dados',
      grupos_dos_autores: ['AAA'],
    });
  });
});

describe('peticoes', () => {
  it('never asks for, or returns, who delivered the petition', async () => {
    const { rest } = await call('peticoes', { texto: 'estrada' });
    const query = rest.to('petitions').searchParams;
    expect(query.get('select')?.split(',')).not.toContain('author');
    expect(query.get('subject')).toBe('imatch.[eéèê]str[aáàâã]d[aáàâã]');

    const answer = await answerOf('peticoes');
    expect(JSON.stringify(answer)).not.toContain('Nome que nunca deve sair');
    expect(answer.resultados[0]).toEqual({
      id: '34220',
      numero: '77',
      assunto: 'Pela requalificação de uma estrada de exemplo',
      estado: 'Em apreciação',
      data_de_entrada: '2026-09-15',
      assinaturas: 'sem dados',
      url: `${SITE_URL}/peticoes/34220`,
      url_oficial:
        'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePeticao.aspx?BID=34220',
    });
  });
});

describe('estado_dos_dados', () => {
  it('lists each dataset and what the site holds', async () => {
    const answer = await answerOf('estado_dos_dados');
    expect(answer.url).toBe(`${SITE_URL}/dados`);
    expect(answer.conjuntos).toHaveLength(6);
    expect(answer.conjuntos[0]).toEqual({
      conjunto: 'agenda',
      verificado_em: SYNCED_AT,
      alterado_em: '2026-12-28T06:10:00+00:00',
    });
    expect(answer.conjuntos[3]).toEqual({
      conjunto: 'iniciativas',
      verificado_em: SYNCED_AT,
      alterado_em: 'sem dados',
    });
    expect(answer.registos.deputados_em_funcoes).toBe(230);
  });

  it('tells an empty table from a real zero', async () => {
    const answer = await answerOf('estado_dos_dados');
    // No votes stored is «unknown»; no deputy without attendance is a fact.
    expect(answer.registos.votacoes).toBe('sem dados');
    expect(answer.o_que_falta.deputados_sem_presencas).toBe(0);
    expect(answer.o_que_falta.iniciativas_sem_votacao).toBe('sem dados');
    expect(answer.o_que_falta.votacoes_sem_posicao_por_grupo).toBe(12);
  });
});
