import type { Page, Route } from '@playwright/test';

/**
 * A small stand-in for the database, for the pages that show the path of one proposal.
 * It answers the filters and the `select` of each request the way PostgREST would, so the
 * number of requests and the size of the answers are the ones the page really asks for.
 * All rows are invented sample data.
 */

type Row = Record<string, unknown>;

function isoDay(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toISOString().slice(0, 10);
}

export const FUTURE_DAY = isoDay(14);

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const PARTIES: Row[] = [
  { id: uuid(1), acronym: 'CH', name: 'Chega', color: '#202056' },
  { id: uuid(2), acronym: 'IL', name: 'Iniciativa Liberal', color: '#00aeef' },
  { id: uuid(3), acronym: 'L', name: 'Livre', color: '#00cd8c' },
  { id: uuid(4), acronym: 'PS', name: 'Partido Socialista', color: '#ff66ff' },
  { id: uuid(5), acronym: 'PSD', name: 'Partido Social Democrata', color: '#ff9900' },
];

const DEPUTIES: Row[] = [
  {
    id: uuid(101),
    name: 'Ana Exemplo Silva',
    short_name: 'Ana Exemplo',
    parties: { acronym: 'PS', color: '#ff66ff' },
  },
  {
    id: uuid(102),
    name: 'Rui Amostra Costa',
    short_name: 'Rui Amostra',
    parties: { acronym: 'L', color: '#00cd8c' },
  },
];

function initiative(n: number, title: string, number: string, submitted: string | null): Row {
  return {
    id: uuid(n),
    external_id: String(n),
    title,
    number,
    type: 'Projeto de Lei',
    type_desc: null,
    status: 'Votação na generalidade',
    submitted_at: submitted,
    legislature: 17,
    source_url: null,
    created_at: '2026-01-01T00:00:00Z',
  };
}

const INITIATIVES: Row[] = [
  initiative(9001, 'Regime de apoio às bibliotecas escolares', '101/XVII', '2026-01-12'),
  initiative(9002, 'Reforço das bibliotecas municipais', '102/XVII', '2026-01-20'),
  initiative(9003, 'Programa de leitura nas escolas do interior', '103/XVII', '2026-03-02'),
  initiative(9004, 'Horário alargado das bibliotecas públicas', '104/XVII', '2026-01-22'),
  initiative(9005, 'Rede de bibliotecas itinerantes', '105/XVII', '2026-01-25'),
  initiative(9006, 'Fundo de aquisição de livros escolares', '106/XVII', '2026-01-27'),
  initiative(9007, 'Dia nacional da leitura em voz alta', '107/XVII', '2026-05-11'),
];

function vote(
  id: string,
  ini: number,
  day: string,
  session: number,
  result: 'approved' | 'rejected',
  favor: string[],
  against: string[],
  abstain: string[]
): Row {
  return {
    id: uuid(Number(id.replace(/\D/g, ''))),
    external_id: id,
    initiative_id: uuid(ini),
    session_number: session,
    voted_at: day,
    result,
    is_unanimous: false,
    parties_favor: favor,
    parties_against: against,
    parties_abstain: abstain,
    synced_at: '2026-12-29T07:00:00Z',
  };
}

const VOTES: Row[] = [
  vote('V-9001', 9001, '2026-02-20', 41, 'approved', ['PS', 'PSD', 'L'], ['CH'], ['IL']),
  vote('V-9002', 9001, '2026-04-10', 58, 'approved', ['PS', 'PSD', 'L', 'IL'], ['CH'], []),
  vote('V-9003', 9002, '2026-02-20', 41, 'rejected', ['PS', 'L'], ['PSD', 'CH'], ['IL']),
];

const AUTHORS: Record<string, string[]> = { [uuid(9001)]: [uuid(101), uuid(102)] };

const PETITIONS: Row[] = [
  {
    id: uuid(9101),
    external_id: '9101',
    number: '45',
    session: '1',
    legislature: 17,
    legislature_roman: 'XVII',
    subject: 'Pela abertura das bibliotecas escolares durante todo o dia',
    author: 'Nome Não Mostrado',
    status: 'Concluída',
    entered_at: '2025-11-03',
    signatures: 8120,
    initial_signatures: null,
    text_url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?example=9101',
    debate_at: null,
    archived_at: '2026-01-30',
    originated_initiative_external_ids: ['9001'],
    observations: null,
    documents: [],
    links: [],
    updated_at: '2026-12-29T07:00:00Z',
  },
  {
    id: uuid(9102),
    external_id: '9102',
    number: '46',
    session: '1',
    legislature: 17,
    legislature_roman: 'XVII',
    subject: 'Mais salas de estudo nos bairros',
    author: 'Nome Não Mostrado',
    status: 'Em apreciação',
    entered_at: '2026-02-02',
    signatures: 1500,
    initial_signatures: null,
    text_url: null,
    debate_at: null,
    archived_at: null,
    originated_initiative_external_ids: [],
    observations: null,
    documents: [],
    links: [],
    updated_at: '2026-12-29T07:00:00Z',
  },
];

const PETITION_STEPS: Row[] = [
  {
    id: uuid(9151),
    petition_id: uuid(9101),
    committee_external_id: '7',
    committee_name: 'Comissão de Educação e Ciência',
    committee_number: '8',
    step_order: 1,
    status: 'Concluída',
    referred_at: '2025-11-10',
    admitted_at: '2025-11-24',
    reopened_at: null,
    sent_to_par_at: null,
    archived_at: '2026-01-30',
    hearings: [],
    final_reports: [],
    documents: [],
  },
];

function agenda(
  id: number,
  day: string,
  type: 'plenary' | 'committee',
  title: string,
  ids: string[]
): Row {
  return {
    id: uuid(id),
    external_id: id,
    event_date: day,
    end_date: null,
    start_time: '15:00:00',
    end_time: null,
    all_day: false,
    post_plenary: false,
    title,
    subtitle: null,
    event_type: type,
    section: null,
    committee: type === 'committee' ? 'Comissão de Educação e Ciência' : null,
    location: null,
    meeting_number: null,
    official_url: `https://agenda.parlamento.pt/?example=${id}`,
    summary: 'Resumo de exemplo da reunião, com a ordem do dia e os pontos em discussão. '.repeat(
      6
    ),
    summary_excerpt: 'Resumo de exemplo da reunião.',
    has_more_summary: true,
    initiative_external_ids: ids,
    legislature: 'XVII',
    order_value: 0,
  };
}

const AGENDA: Row[] = [
  agenda(9201, '2026-02-18', 'plenary', 'Reunião plenária: debate na generalidade', ['9001']),
  agenda(9202, '2026-02-20', 'plenary', 'Reunião plenária: votações', ['9001', '9002']),
  agenda(9203, '2026-03-04', 'committee', 'Audição em comissão', ['9001']),
  agenda(9204, FUTURE_DAY, 'committee', 'Discussão na especialidade', ['9003']),
];

const DECREES: Row[] = [
  {
    decree_key: '9301',
    decree_external_id: '9301',
    legislature: 17,
    decree_number: '17',
    title: 'Aprova o regime de apoio às bibliotecas escolares',
    version: 1,
    previous_decree_key: null,
    next_decree_key: null,
    law_external_id: '9302',
    initiative_external_ids: ['9001', '9002', '9004', '9005', '9006'],
    related_diploma_external_ids: ['9301', '9302'],
    steps: [
      {
        kind: 'decree_published',
        code: '290',
        phase: 'Decreto (Publicação)',
        date: '2026-04-28',
        vote_result: null,
        court_ruling: null,
        url: 'https://debates.parlamento.pt/?example=9301',
      },
      {
        kind: 'sent',
        code: '300',
        phase: 'Envio para promulgação',
        date: '2026-05-04',
        vote_result: null,
        court_ruling: null,
        url: null,
      },
      {
        kind: 'promulgated',
        code: '310',
        phase: 'Promulgação',
        date: '2026-05-20',
        vote_result: null,
        court_ruling: null,
        url: null,
      },
      {
        kind: 'law_published',
        code: '330',
        phase: 'Lei (Publicação DR)',
        date: '2026-06-02',
        vote_result: null,
        court_ruling: null,
        url: null,
      },
    ],
    is_vetoed: false,
    is_promulgated: true,
    is_awaiting_promulgation: false,
    is_confirmed_after_veto: false,
    first_step_at: '2026-04-28',
    last_step_at: '2026-06-02',
  },
];

function diploma(n: number, extra: Row): Row {
  return {
    external_id: String(n),
    type: 'Lei',
    type_code: 'L',
    number: '31',
    civil_year: 2026,
    session: 1,
    legislature: 17,
    title: 'Aprova o regime de apoio às bibliotecas escolares',
    text_url: `https://app.parlamento.pt/webutils/docs/doc.pdf?example=${n}`,
    is_published_dr: false,
    published_at: null,
    dr_number: null,
    dr_type: null,
    dr_url: null,
    dar_published_at: null,
    dar_number: null,
    dar_url: null,
    decree_external_id: null,
    decree_number: null,
    decree_year: null,
    activity_date: null,
    observations: null,
    superseded_by_external_id: null,
    publications: [],
    ...extra,
  };
}

const DIPLOMAS: Row[] = [
  diploma(9301, {
    type: 'Decreto da Assembleia da República',
    type_code: 'D',
    number: '17',
    dar_published_at: '2026-04-28',
    dar_number: '88',
    dar_url: 'https://debates.parlamento.pt/?example=9301',
    activity_date: '2026-04-28',
    superseded_by_external_id: '9302',
  }),
  diploma(9302, {
    is_published_dr: true,
    published_at: '2026-06-02',
    dr_number: '106',
    dr_type: 'Diário da República I série',
    dr_url: 'https://diariodarepublica.pt/dr/detalhe/lei/31-2026-example',
    dar_published_at: '2026-04-28',
    dar_number: '88',
    dar_url: 'https://debates.parlamento.pt/?example=9301',
    decree_external_id: '9301',
    decree_number: '17',
    decree_year: 2026,
    activity_date: '2026-06-02',
    publications: [
      {
        date: '2026-06-02',
        number: '106',
        type: 'Diário da República I série',
        type_code: 'DR',
        is_dr: true,
        is_dar: false,
        supplement: null,
        observations: null,
        url: 'https://diariodarepublica.pt/dr/detalhe/lei/31-2026-example',
      },
    ],
  }),
  diploma(9303, {
    type: 'Deliberação',
    type_code: 'DL',
    number: '4-PL',
    title: 'Calendário das reuniões plenárias',
    dar_published_at: '2026-03-12',
    activity_date: '2026-03-12',
  }),
];

const DIPLOMA_INITIATIVES: Row[] = ['9001', '9002', '9004', '9005', '9006'].flatMap((ini) =>
  ['9301', '9302'].map((dip) => ({
    diploma_external_id: dip,
    initiative_external_id: ini,
    initiative_number: `${Number(ini) - 8900}`,
    initiative_type: 'J',
    initiative_text_url: `https://app.parlamento.pt/webutils/docs/doc.pdf?example=ini-${ini}`,
  }))
);

const THEME_ITEMS: Row[] = [
  { item_type: 'initiative', external_id: '9001', theme: 'educacao', legislature: 17 },
  { item_type: 'diploma', external_id: '9302', theme: 'educacao', legislature: 17 },
  { item_type: 'petition', external_id: '9101', theme: 'educacao', legislature: 17 },
].map((row) => ({ ...row, official_signal: 'Comissão de Educação e Ciência', keyword: null }));

const SYNC_STATE: Row[] = ['diplomas', 'peticoes', 'agenda', 'iniciativas'].map((dataset) => ({
  dataset,
  last_synced_at: new Date().toISOString(),
  last_changed_at: new Date().toISOString(),
}));

/** Tables with their embedded relations, as each `select` may ask for them. */
function tables(): Record<string, Row[]> {
  const iniByUuid = new Map(INITIATIVES.map((ini) => [ini.id as string, ini]));
  const dipById = new Map(DIPLOMAS.map((dip) => [dip.external_id as string, dip]));
  return {
    parties: PARTIES,
    initiatives: INITIATIVES.map((ini) => ({
      ...ini,
      party_votes: VOTES.filter((v) => v.initiative_id === ini.id),
      initiative_authors: (AUTHORS[ini.id as string] ?? []).map((id) => ({
        deputies: DEPUTIES.find((d) => d.id === id),
      })),
    })),
    party_votes: VOTES.map((v) => ({
      ...v,
      initiatives: iniByUuid.get(v.initiative_id as string),
    })),
    petitions: PETITIONS,
    petition_committee_steps: PETITION_STEPS,
    agenda_events: AGENDA,
    decree_processes: DECREES,
    diplomas: DIPLOMAS.map((dip) => ({
      ...dip,
      diploma_initiatives: DIPLOMA_INITIATIVES.filter(
        (ref) => ref.diploma_external_id === dip.external_id
      ),
    })),
    diploma_initiatives: DIPLOMA_INITIATIVES.map((ref) => ({
      ...ref,
      diplomas: dipById.get(ref.diploma_external_id as string),
    })),
    theme_items: THEME_ITEMS,
    sync_state: SYNC_STATE,
  };
}

/** Splits on commas that are not inside brackets. */
function splitTop(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of text) {
    if (ch === '(' || ch === '{') depth++;
    if (ch === ')' || ch === '}') depth--;
    if (ch === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  if (current) parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}

function listOf(value: string): string[] {
  return splitTop(value.replace(/^[({]|[)}]$/g, '')).map((item) => item.replace(/^"|"$/g, ''));
}

function matches(row: Row, column: string, expr: string): boolean {
  const dot = expr.indexOf('.');
  const op = expr.slice(0, dot);
  const value = expr.slice(dot + 1);
  const cell = row[column];
  switch (op) {
    case 'eq':
      return String(cell) === value;
    case 'neq':
      return String(cell) !== value;
    case 'gte':
      return String(cell ?? '') >= value;
    case 'lte':
      return String(cell ?? '') <= value;
    case 'is':
      return value === 'null' ? cell === null || cell === undefined : String(cell) === value;
    case 'in':
      return listOf(value).includes(String(cell));
    case 'ov':
      return Array.isArray(cell) && listOf(value).some((item) => cell.map(String).includes(item));
    case 'cs':
      return Array.isArray(cell) && listOf(value).every((item) => cell.map(String).includes(item));
    default:
      return true;
  }
}

function matchesOr(row: Row, expr: string): boolean {
  return splitTop(expr.replace(/^\(|\)$/g, '')).some((condition) => {
    const dot = condition.indexOf('.');
    return matches(row, condition.slice(0, dot), condition.slice(dot + 1));
  });
}

function project(row: Row, select: string | null): Row {
  if (!select || select === '*') return row;
  const out: Row = {};
  for (const token of splitTop(select)) {
    const open = token.indexOf('(');
    const name = (open === -1 ? token : token.slice(0, open)).replace(/!.*$/, '').trim();
    if (!(name in row)) continue;
    const value = row[name];
    const inner = open === -1 ? null : token.slice(open + 1, token.lastIndexOf(')'));
    if (inner && Array.isArray(value)) out[name] = value.map((item) => project(item as Row, inner));
    else if (inner && value && typeof value === 'object') out[name] = project(value as Row, inner);
    else out[name] = value;
  }
  return out;
}

const RESERVED = new Set(['select', 'order', 'limit', 'offset', 'or', 'and']);

export interface ProposalMockOptions {
  /** Tables whose requests fail, to show a page with part of the path missing. */
  failing?: string[];
}

export interface ProposalMockLog {
  /** One entry per request to the database: the table, its filters and the size of the answer in bytes. */
  requests: { table: string; query: string; bytes: number }[];
}

async function answer(route: Route, log: ProposalMockLog, options: ProposalMockOptions) {
  const request = route.request();
  const url = new URL(request.url());
  const name = url.pathname.replace(/^.*\/rest\/v1\//, '');
  const fulfil = async (status: number, body: unknown, headers: Record<string, string> = {}) => {
    const text = body === undefined ? '' : JSON.stringify(body);
    log.requests.push({ table: name, query: url.search, bytes: Buffer.byteLength(text) });
    await route.fulfill({ status, contentType: 'application/json', body: text, headers });
  };

  if (options.failing?.includes(name)) {
    await fulfil(500, { code: 'XX000', message: 'falha simulada' });
    return;
  }
  if (name === 'rpc/get_decree_processes_summary') {
    await fulfil(200, { legislature: 17, last_synced_at: '2026-12-29T07:00:00Z' });
    return;
  }

  const rows = tables()[name];
  if (!rows) {
    await fulfil(200, name.startsWith('rpc/') ? null : []);
    return;
  }

  let result = rows;
  for (const [key, value] of url.searchParams) {
    if (key === 'or') {
      result = result.filter((row) => matchesOr(row, value));
    } else if (key.includes('.')) {
      // A filter on an embedded table (`!inner`): keeps the matching children, drops childless rows.
      const [child = '', column = ''] = key.split('.');
      result = result
        .map((row) => {
          const kept = ((row[child] ?? []) as Row[]).filter((item) => matches(item, column, value));
          return { ...row, [child]: kept };
        })
        .filter((row) => (row[child] as Row[]).length > 0);
    } else if (!RESERVED.has(key)) {
      result = result.filter((row) => matches(row, key, value));
    }
  }
  const limit = url.searchParams.get('limit');
  if (limit) result = result.slice(0, Number(limit));
  const body = result.map((row) => project(row, url.searchParams.get('select')));
  const range = { 'content-range': `0-${Math.max(body.length - 1, 0)}/${body.length}` };

  if (request.method() === 'HEAD') {
    await fulfil(200, undefined, range);
  } else if (request.headers().accept?.includes('vnd.pgrst.object')) {
    if (body.length === 1) await fulfil(200, body[0]);
    else await fulfil(406, { code: 'PGRST116', message: 'no single row' });
  } else {
    await fulfil(200, body, range);
  }
}

/**
 * Answers every database request of the page from the sample rows and lets nothing else
 * leave the machine. Returns the log of what was asked.
 */
export async function mockProposalApi(
  page: Page,
  options: ProposalMockOptions = {}
): Promise<ProposalMockLog> {
  const log: ProposalMockLog = { requests: [] };
  await page.route(
    (url) => !['localhost', '127.0.0.1'].includes(url.hostname) || url.port === '54321',
    (route) => route.abort()
  );
  await page.route('**/rest/v1/**', (route) => answer(route, log, options));
  return log;
}
