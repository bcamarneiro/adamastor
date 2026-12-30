/**
 * The lists of a page, as the server writes them into the HTML: what a search engine, an
 * AI crawler or a reader without JavaScript gets. Every list says in which order it is and
 * what it covers, and every item links to its own page and, where there is one, to the
 * official record. No list is ordered by a measure of deputies or parties.
 *
 * A read that fails leaves its list out and marks the page as partial. «sem dados» is only
 * for a field that is empty in the records, never for a database that did not answer.
 */

import { SECTIONS } from '../../components/layout/siteMap.js';
import {
  type AgendaEventType,
  eventTypeBadge,
  formatEventTimeLisbon,
  todayInLisbon,
} from '../../services/agenda/agenda.js';
import { officialUrl, POSITION_LABEL, positionOf } from '../../services/votes/votes.js';
import {
  selectWeekVotes,
  WEEK_VOTE_RULE_TEXT,
  WEEK_VOTE_SCOPE_NOTE,
  type WeekVoteRow,
} from '../../services/week/week.js';
import { formatPlenaryAttendance } from './attendance.js';
import { formatIsoWeekRange, isoWeekBounds, isoWeekOfDate } from './isoWeek.js';
import type { LoadedRecord } from './load.js';
import {
  type DiplomaFacts,
  diplomaPreview,
  diplomaPublicationLine,
  diplomaRef,
  formatIsoDay,
  type InitiativeFacts,
  initiativePreview,
  NO_DATA,
  OTHER_THEME_ID,
  type PetitionFacts,
  petitionPreview,
  type StaticPagePath,
  THEME_TEXT,
  themeText,
  type VoteFacts,
  votePreview,
} from './previews.js';

export interface SummaryItem {
  href: string | null;
  label: string;
  details?: string;
  /** The official record of this very item. */
  source?: string | null;
}

export interface SummarySection {
  heading: string;
  /** The order of the list and what it covers. */
  note?: string;
  items: SummaryItem[];
}

/** Reads rows of a table. Null when the database did not answer. */
export type ReadRows = <T>(table: string, query: Record<string, string>) => Promise<T[] | null>;

export interface LoadedLists {
  sections: SummarySection[];
  /** True when at least one list could not be read: the page is then asked again soon. */
  partial: boolean;
}

/** How many items a long list shows. The rest is one click away, in the app and the sitemap. */
export const LIST_LIMIT = 30;
const HOME_VOTES = 5;

const LEGISLATURE = '17';
const LEGISLATURE_LABEL = 'XVII Legislatura';
const VOTE_COLUMNS =
  'external_id,voted_at,result,is_unanimous,parties_favor,parties_against,parties_abstain';
const VOTE_ORDER = 'voted_at.desc,initiative_id.asc,external_id.asc';

const byName = (a: string, b: string) => a.localeCompare(b, 'pt');
const clean = (value: string | null | undefined) => value?.replace(/\s+/g, ' ').trim() || null;

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------

function voteItem(vote: VoteFacts): SummaryItem {
  const preview = votePreview(vote);
  const initiative = clean(vote.initiatives?.external_id);
  return {
    href: preview.path,
    label: preview.card.title,
    details: preview.description,
    source: initiative ? officialUrl(initiative) : null,
  };
}

/** The position of one group, only as recorded: a unanimous result does not fill it in. */
function partyVoteItem(vote: VoteFacts, acronym: string): SummaryItem {
  const position = positionOf(vote, acronym);
  const said = position === 'sem registo' ? NO_DATA : POSITION_LABEL[position].toLowerCase();
  const item = voteItem(vote);
  return { ...item, details: `Posição do ${acronym}: ${said}. ${item.details}` };
}

interface DeputyRow {
  id: string;
  name: string | null;
  short_name: string | null;
  party_acronym: string | null;
  district_name: string | null;
  attendance_rate: number | null;
  meetings_attended: number | null;
  meetings_total: number | null;
}

function deputyItem(deputy: DeputyRow): SummaryItem {
  return {
    href: `/deputado/${encodeURIComponent(deputy.id)}`,
    label: clean(deputy.short_name) ?? clean(deputy.name) ?? NO_DATA,
    details: `Partido: ${clean(deputy.party_acronym) ?? NO_DATA}. Círculo eleitoral: ${
      clean(deputy.district_name) ?? NO_DATA
    }. Presenças em plenário: ${formatPlenaryAttendance(deputy)}.`,
  };
}

type InitiativeRow = InitiativeFacts;

function initiativeItem(initiative: InitiativeRow): SummaryItem {
  const preview = initiativePreview(initiative);
  return {
    href: preview.path,
    label: preview.card.title,
    details: `${preview.description} Apresentada a ${formatIsoDay(initiative.submitted_at)}.`,
    source: clean(initiative.source_url) ?? officialUrl(initiative.external_id),
  };
}

function diplomaItem(diploma: DiplomaFacts): SummaryItem {
  return {
    href: diplomaPreview(diploma).path,
    label: `${diplomaRef(diploma)} — ${clean(diploma.title) ?? 'Sem título'}`,
    details: `${diplomaPublicationLine(diploma)}.`,
    source: clean(diploma.text_url) ?? clean(diploma.dr_url),
  };
}

function petitionItem(petition: PetitionFacts): SummaryItem {
  const preview = petitionPreview(petition);
  return {
    href: preview.path,
    label: preview.card.title,
    details: `${preview.title}. ${preview.card.facts
      .map((fact) => `${fact.label}: ${fact.value}.`)
      .join(' ')}`,
    source: `https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePeticao.aspx?BID=${encodeURIComponent(petition.external_id)}`,
  };
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

/** Null: not read. An empty list is left out of the page and is not a failure. */
type Section = SummarySection | null;

async function section<T>(
  rows: Promise<T[] | null>,
  build: (rows: T[]) => SummarySection
): Promise<Section> {
  const read = await rows;
  return read ? build(read) : null;
}

const readVotes = (read: ReadRows, limit: number, filter: Record<string, string> = {}) =>
  read<WeekVoteRow>('party_votes', {
    select: `${VOTE_COLUMNS},initiatives!inner(external_id,number,type,title)`,
    'initiatives.legislature': `eq.${LEGISLATURE}`,
    order: VOTE_ORDER,
    limit: String(limit),
    ...filter,
  });

const VOTES_NOTE = (shown: number) =>
  `As ${shown} votações mais recentes em plenário, da mais recente para a mais antiga (${LEGISLATURE_LABEL}). A posição é a de cada grupo parlamentar.`;

const latestVotes = (read: ReadRows, limit: number) =>
  section(readVotes(read, limit), (rows) => ({
    heading: 'Votações mais recentes',
    note: VOTES_NOTE(rows.length),
    items: rows.map(voteItem),
  }));

async function deputies(
  read: ReadRows,
  heading: string,
  filter: Record<string, string> = {}
): Promise<Section> {
  // Never request work_score, grade, national_rank, district_rank, photo_url or birth_date.
  const rows = await read<DeputyRow>('deputy_details', {
    select:
      'id,name,short_name,party_acronym,district_name,attendance_rate,meetings_attended,meetings_total',
    is_active: 'eq.true',
    legislature: `eq.${LEGISLATURE}`,
    order: 'short_name.asc,id.asc',
    ...filter,
  });
  if (!rows) return null;
  return {
    heading,
    note: `Por ordem alfabética (${LEGISLATURE_LABEL}). As presenças contam só reuniões plenárias, não o trabalho em comissão.`,
    items: rows
      .map(deputyItem)
      .sort((a, b) => byName(a.label, b.label) || (a.href ?? '').localeCompare(b.href ?? '')),
  };
}

interface PartyRow {
  acronym: string;
  name: string | null;
  deputy_count: number | null;
}

const parties = (read: ReadRows) =>
  section(
    read<PartyRow>('party_stats', {
      select: 'acronym,name,deputy_count',
      order: 'deputy_count.desc,acronym.asc',
    }),
    (rows) => ({
      heading: 'Partidos com assento parlamentar',
      note: `Pelo número de deputados em funções e, em caso de igualdade, por ordem alfabética (${LEGISLATURE_LABEL}).`,
      items: rows.map((party) => ({
        href: `/partidos/${encodeURIComponent(party.acronym.trim().toLowerCase())}`,
        label: [party.acronym.trim(), clean(party.name)].filter(Boolean).join(' — '),
        details: `Deputados em funções: ${party.deputy_count ?? NO_DATA}.`,
      })),
    })
  );

interface DistrictRow {
  name: string;
  slug: string;
  deputy_count: number | null;
}

const districts = (read: ReadRows, base: '/distrito' | '/semana') =>
  section(
    read<DistrictRow>('districts', { select: 'name,slug,deputy_count', order: 'name.asc' }),
    (rows) => ({
      heading: base === '/semana' ? 'Escolhe o teu círculo' : 'Todos os círculos eleitorais',
      note: `Por ordem alfabética (${LEGISLATURE_LABEL}).`,
      items: [...rows]
        .sort((a, b) => byName(a.name, b.name))
        .map((district) => ({
          href: `${base}/${encodeURIComponent(district.slug.trim())}`,
          label: district.name.trim(),
          details: `Deputados eleitos: ${district.deputy_count ?? NO_DATA}.`,
        })),
    })
  );

const themes = (): SummarySection => ({
  heading: 'Temas',
  note: 'Por ordem alfabética, com «Outros / sem tema atribuído» no fim. O tema de cada registo vem de uma regra fixa, igual para todos os partidos.',
  items: [...Object.keys(THEME_TEXT), OTHER_THEME_ID].map((id) => ({
    href: `/temas/${id}`,
    label: themeText(id)?.name ?? id,
    details: themeText(id)?.description,
  })),
});

const siteSections = (): SummarySection => ({
  heading: 'O que podes consultar',
  items: SECTIONS.map(({ path, label, description }) => ({
    href: path,
    label,
    details: description,
  })),
});

const initiatives = (read: ReadRows) =>
  section(
    read<InitiativeRow>('initiatives', {
      select: 'external_id,title,number,type,type_desc,status,submitted_at,source_url',
      legislature: `eq.${LEGISLATURE}`,
      order: 'submitted_at.desc.nullslast,created_at.desc,id.asc',
      limit: String(LIST_LIMIT),
    }),
    (rows) => ({
      heading: 'Iniciativas mais recentes',
      note: `As ${rows.length} iniciativas mais recentes, pela data de apresentação (${LEGISLATURE_LABEL}).`,
      items: rows.map(initiativeItem),
    })
  );

const diplomas = (read: ReadRows) =>
  section(
    read<DiplomaFacts>('diplomas', {
      select:
        'external_id,type,number,civil_year,title,is_published_dr,published_at,dr_number,dr_type,dar_published_at,text_url,dr_url',
      legislature: `eq.${LEGISLATURE}`,
      superseded_by_external_id: 'is.null',
      order: 'activity_date.desc.nullslast,external_id.desc',
      limit: String(LIST_LIMIT),
    }),
    (rows) => ({
      heading: 'Diplomas mais recentes',
      note: `Os ${rows.length} diplomas com atividade mais recente, do mais recente para o mais antigo (${LEGISLATURE_LABEL}).`,
      items: rows.map(diplomaItem),
    })
  );

const petitions = (read: ReadRows) =>
  section(
    // `author` is never requested: a petitioner is a private citizen.
    read<PetitionFacts>('petitions', {
      select: 'external_id,number,session,legislature_roman,subject,status,entered_at',
      legislature: `eq.${LEGISLATURE}`,
      order: 'entered_at.desc.nullslast,external_id.desc',
      limit: String(LIST_LIMIT),
    }),
    (rows) => ({
      heading: 'Petições mais recentes',
      note: `As ${rows.length} petições mais recentes, pela data de entrada (${LEGISLATURE_LABEL}).`,
      items: rows.map(petitionItem),
    })
  );

interface QuestionRow {
  external_id: string;
  number: string;
  legislature_roman: string;
  session: number | null;
  subject: string;
  entity_name: string | null;
  sent_at: string | null;
  answered_at: string | null;
  official_url: string | null;
}

async function questions(read: ReadRows): Promise<Section> {
  // One row for each addressee, so a question can come more than once.
  const rows = await read<QuestionRow>('government_question_list_items', {
    select:
      'external_id,number,legislature_roman,session,subject,entity_name,sent_at,answered_at,official_url',
    legislature: `eq.${LEGISLATURE}`,
    order: 'sent_at.desc,id.asc',
    limit: String(LIST_LIMIT),
  });
  if (!rows) return null;
  return {
    heading: 'Perguntas mais recentes',
    note: `Da mais recente para a mais antiga, pela data de envio (${LEGISLATURE_LABEL}). Uma pergunta a vários ministérios aparece uma vez por destinatário.`,
    items: rows.map((question) => ({
      href: null,
      label: clean(question.subject) ?? 'Sem título',
      details: `Pergunta n.º ${[question.number, question.legislature_roman, question.session]
        .filter((part) => part !== null && part !== '')
        .join(
          '/'
        )}. Destinatário: ${clean(question.entity_name) ?? NO_DATA}. Enviada a ${formatIsoDay(
        question.sent_at
      )}. ${
        question.answered_at
          ? `Respondida a ${formatIsoDay(question.answered_at)}.`
          : 'Sem resposta registada.'
      }`,
      source: question.official_url,
    })),
  };
}

interface AgendaRow {
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  all_day: boolean;
  title: string;
  event_type: AgendaEventType;
  committee: string | null;
  location: string | null;
  official_url: string | null;
}

const agenda = (read: ReadRows) =>
  section(
    read<AgendaRow>('agenda_events', {
      select:
        'event_date,start_time,end_time,all_day,title,event_type,committee,location,official_url',
      event_date: `gte.${todayInLisbon()}`,
      order: 'event_date.asc,start_time.asc.nullslast,external_id.asc',
      limit: String(LIST_LIMIT),
    }),
    (rows) => ({
      heading: 'Próximos eventos',
      note: 'Do mais próximo para o mais distante, em hora de Lisboa.',
      items: rows.map((event) => ({
        href: null,
        label: clean(event.title) ?? 'Sem título',
        details: `${formatIsoDay(event.event_date)}, ${formatEventTimeLisbon({
          ...event,
          post_plenary: false,
        })}. ${[eventTypeBadge(event.event_type), clean(event.committee), clean(event.location)]
          .filter(Boolean)
          .join(' · ')}.`,
        source: event.official_url,
      })),
    })
  );

async function week(read: ReadRows, wanted: string | undefined): Promise<Section> {
  let weekId = wanted ?? null;
  if (!weekId) {
    const latest = await readVotes(read, 1);
    if (!latest) return null;
    weekId = latest[0]?.voted_at ? isoWeekOfDate(latest[0].voted_at.slice(0, 10)) : null;
  }
  const bounds = weekId ? isoWeekBounds(weekId) : null;
  if (!weekId || !bounds) return { heading: 'Votações da semana', items: [] };

  const rows = await readVotes(read, 1000, {
    and: `(voted_at.gte.${bounds.monday},voted_at.lte.${bounds.sunday})`,
  });
  if (!rows) return null;
  return {
    heading: `Votações da semana de ${formatIsoWeekRange(weekId)}`,
    note: `${WEEK_VOTE_RULE_TEXT} ${WEEK_VOTE_SCOPE_NOTE}`,
    items: selectWeekVotes(rows).map(voteItem),
  };
}

const initiativeVotes = (read: ReadRows, externalId: string) =>
  section(
    read<VoteFacts>('party_votes', {
      select: `${VOTE_COLUMNS},initiatives!inner(external_id,number,type,title)`,
      'initiatives.external_id': `eq.${externalId}`,
      order: 'voted_at.asc,external_id.asc',
    }),
    (rows) => ({
      heading: 'Votações desta iniciativa',
      note: 'Da mais antiga para a mais recente. A posição é a de cada grupo parlamentar.',
      items: rows.map((vote) => {
        const item = voteItem(vote);
        return { ...item, label: `Votação de ${formatIsoDay(vote.voted_at)}` };
      }),
    })
  );

// ---------------------------------------------------------------------------
// Themes: views with their own column names
// ---------------------------------------------------------------------------

interface ThemeVoteRow extends Omit<VoteFacts, 'initiatives'> {
  initiative_external_id: string | null;
  initiative_number: string | null;
  initiative_type: string | null;
  initiative_title: string | null;
}

interface ThemeDiplomaRow {
  external_id: string;
  type: string;
  number: string | null;
  civil_year: number | null;
  title: string;
  is_published_dr: boolean;
  published_at: string | null;
  dr_url: string | null;
}

function themeLists(read: ReadRows, id: string): Array<Promise<Section>> {
  const only = { theme: `eq.${id}`, legislature: `eq.${LEGISLATURE}`, limit: String(LIST_LIMIT) };
  return [
    section(
      read<ThemeVoteRow>('theme_vote_items', {
        select: `${VOTE_COLUMNS},initiative_external_id,initiative_number,initiative_type,initiative_title`,
        order: 'voted_at.desc,external_id.asc',
        ...only,
      }),
      (rows) => ({
        heading: 'Votações mais recentes sobre este tema',
        note: VOTES_NOTE(rows.length),
        items: rows.map((row) =>
          voteItem({
            ...row,
            initiatives: {
              external_id: row.initiative_external_id,
              number: row.initiative_number,
              type: row.initiative_type,
              title: row.initiative_title,
            },
          })
        ),
      })
    ),
    section(
      read<InitiativeRow>('theme_initiative_items', {
        select: 'external_id,title,number,type,type_desc,status,submitted_at',
        order: 'submitted_at.desc.nullslast,external_id.desc',
        ...only,
      }),
      (rows) => ({
        heading: 'Iniciativas mais recentes sobre este tema',
        note: `As ${rows.length} mais recentes, pela data de apresentação (${LEGISLATURE_LABEL}).`,
        items: rows.map(initiativeItem),
      })
    ),
    section(
      read<ThemeDiplomaRow>('theme_diploma_items', {
        select: 'external_id,type,number,civil_year,title,is_published_dr,published_at,dr_url',
        order: 'activity_date.desc.nullslast,external_id.desc',
        ...only,
      }),
      (rows) => ({
        heading: 'Diplomas mais recentes sobre este tema',
        note: `Os ${rows.length} com atividade mais recente (${LEGISLATURE_LABEL}).`,
        items: rows.map((row) => ({
          href: `/diplomas/${encodeURIComponent(row.external_id)}`,
          label: `${diplomaRef(row)} — ${clean(row.title) ?? 'Sem título'}`,
          details: row.is_published_dr
            ? `Publicado em Diário da República a ${formatIsoDay(row.published_at)}.`
            : 'Sem publicação em Diário da República registada.',
          source: row.dr_url,
        })),
      })
    ),
  ];
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------

/**
 * `/como-votavas` is not here on purpose: the page asks for the reader's position before it
 * shows any result, and a list of results in the HTML would answer first.
 */
const STATIC_LISTS: Partial<Record<StaticPagePath, (read: ReadRows) => Array<Promise<Section>>>> = {
  '/votacoes': (read) => [latestVotes(read, LIST_LIMIT)],
  '/parliament': (read) => [deputies(read, 'Deputados em funções')],
  '/lista': (read) => [deputies(read, 'Deputados em funções')],
  '/partidos': (read) => [parties(read)],
  '/partidos/comparar': (read) => [parties(read)],
  '/distritos': (read) => [districts(read, '/distrito')],
  '/distritos/comparar': (read) => [districts(read, '/distrito')],
  '/report-card': (read) => [districts(read, '/distrito')],
  '/semana': (read) => [districts(read, '/semana')],
  '/temas': () => [Promise.resolve(themes())],
  '/initiatives': (read) => [initiatives(read)],
  '/diplomas': (read) => [diplomas(read)],
  '/peticoes': (read) => [petitions(read)],
  '/perguntas': (read) => [questions(read)],
  '/agenda': (read) => [agenda(read)],
};

function listsOf(record: LoadedRecord, read: ReadRows): Array<Promise<Section>> {
  switch (record.kind) {
    case 'home':
      return [
        Promise.resolve(siteSections()),
        latestVotes(read, HOME_VOTES),
        parties(read),
        Promise.resolve(themes()),
      ];
    case 'static':
      return STATIC_LISTS[record.path]?.(read) ?? [];
    case 'theme':
      return themeLists(read, record.id);
    case 'party': {
      const acronym = record.facts.acronym.trim();
      return [
        section(readVotes(read, LIST_LIMIT), (rows) => ({
          heading: `Como votou o ${acronym}`,
          note: `${VOTES_NOTE(rows.length)} «${NO_DATA}» quer dizer que os dados do Parlamento não registam a posição do ${acronym} nessa votação.`,
          items: rows.map((vote) => partyVoteItem(vote, acronym)),
        })),
        deputies(read, `Deputados do ${acronym}`, { party_acronym: `eq.${acronym}` }),
      ];
    }
    case 'district':
      return [
        deputies(read, `Deputados eleitos por ${record.facts.name.trim()}`, {
          district_slug: `eq.${record.facts.slug}`,
        }),
      ];
    case 'week':
      return [
        week(read, record.week),
        deputies(read, `Deputados eleitos por ${record.facts.name.trim()}`, {
          district_slug: `eq.${record.facts.slug}`,
        }),
      ];
    case 'initiative':
      return [initiativeVotes(read, record.facts.external_id)];
    default:
      return [];
  }
}

export async function loadLists(record: LoadedRecord, read: ReadRows): Promise<LoadedLists> {
  const lists = await Promise.all(listsOf(record, read).map((list) => list.catch(() => null)));
  return {
    sections: lists.filter((list): list is SummarySection => !!list && list.items.length > 0),
    partial: lists.some((list) => list === null),
  };
}
