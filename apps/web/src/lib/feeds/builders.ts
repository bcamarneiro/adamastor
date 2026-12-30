import {
  diplomaRef,
  formatIsoDay,
  NO_DATA,
  petitionCode,
  THEME_TEXT,
  voteResultLabel,
} from '../share/previews.js';
import { BASE_URL, SITE_NAME, SOURCE_NAME } from '../share/site.js';
import { accentInsensitivePattern, fold } from '../text.js';
import {
  type AtomEntry,
  type AtomFeed,
  MAX_ENTRIES,
  resolveFeedUpdated,
  toAtomTimestamp,
  utcDayStart,
} from './atom.js';
import { FeedBackendError, type FeedRestClient, type QueryParam } from './rest.js';
import {
  getFeedThemeInfo,
  MAX_SEARCH_LENGTH,
  MIN_SEARCH_LENGTH,
  ministrySlug,
  OTHER_THEME_ID,
  OTHER_THEME_INFO,
} from './routes.js';

export const LEGISLATURE = 17;
export const LEGISLATURE_ROMAN = 'XVII';
export const LEGISLATURE_LABEL = 'XVII Legislatura';

const OPEN_DATA_URL = 'https://www.parlamento.pt/Cidadania/Paginas/DadosAbertos.aspx';
const INITIATIVES_OPEN_DATA_URL = 'https://www.parlamento.pt/Cidadania/Paginas/DAIniciativas.aspx';
const DIPLOMAS_OPEN_DATA_URL =
  'https://www.parlamento.pt/Cidadania/Paginas/DADiplomasAprovados.aspx';

const NUMBER_FORMAT = new Intl.NumberFormat('pt-PT');
const MAX_SEARCH_WORDS = 8;

/** Thrown when a valid parameter format refers to a record that does not exist (HTTP 404). */
export class FeedNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FeedNotFoundError';
  }
}

export interface FeedBuildContext {
  client: FeedRestClient;
  now: Date;
}

interface SortableEntry {
  sortKey: string;
  tieKey: string;
  entry: AtomEntry;
}

function cleanText(value: string | null | undefined): string | null {
  const trimmed = value?.replace(/\s+/g, ' ').trim();
  return trimmed || null;
}

function siteUrl(path: string): string {
  return `${BASE_URL}${path}`;
}

function officialInitiativeUrl(externalId: string): string {
  return `https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=${encodeURIComponent(externalId)}`;
}

function officialPetitionUrl(externalId: string): string {
  return `https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePeticao.aspx?BID=${encodeURIComponent(externalId)}`;
}

function officialQuestionUrl(externalId: string): string {
  return `https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePerguntaRequerimento.aspx?BID=${encodeURIComponent(externalId)}`;
}

function unwrapOne<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function groupsList(parties: string[] | null | undefined): string[] {
  return (parties ?? []).map((party) => party.trim()).filter(Boolean);
}

function todayUtcIso(now: Date): string {
  return now.toISOString().slice(0, 10);
}

async function loadSyncTimestamp(
  client: FeedRestClient,
  dataset: string | null
): Promise<string | null> {
  try {
    const params: QueryParam[] = dataset
      ? [
          ['dataset', `eq.${dataset}`],
          ['limit', '1'],
        ]
      : [
          ['order', 'last_synced_at.desc.nullslast'],
          ['limit', '1'],
        ];
    const { rows } = await client.selectRows<{ last_synced_at: string | null }>(
      'sync_state',
      'last_synced_at',
      params
    );
    return rows[0]?.last_synced_at ?? null;
  } catch {
    return null;
  }
}

function sortAndLimit(items: SortableEntry[]): AtomEntry[] {
  return [...items]
    .sort((a, b) => {
      if (a.sortKey !== b.sortKey) return b.sortKey.localeCompare(a.sortKey);
      return a.tieKey.localeCompare(b.tieKey);
    })
    .slice(0, MAX_ENTRIES)
    .map((item) => item.entry);
}

function entryId(kind: string, key: string): string {
  return `tag:debaixo-dolho.vercel.app,2026:${kind}:${encodeURIComponent(key)}`;
}

// ---------------------------------------------------------------------------
// Entry builders (shared across feeds)
// ---------------------------------------------------------------------------

interface VoteRow {
  external_id: string;
  voted_at: string;
  result: string | null;
  is_unanimous: boolean | null;
  parties_favor: string[] | null;
  parties_against: string[] | null;
  parties_abstain: string[] | null;
  created_at?: string | null;
  initiatives?:
    | {
        external_id: string;
        number: string | null;
        type: string | null;
        type_desc?: string | null;
        title: string | null;
        source_url?: string | null;
      }
    | {
        external_id: string;
        number: string | null;
        type: string | null;
        type_desc?: string | null;
        title: string | null;
        source_url?: string | null;
      }[]
    | null;
}

interface ThemeVoteRow {
  external_id: string;
  voted_at: string;
  result: string | null;
  is_unanimous: boolean | null;
  parties_favor: string[] | null;
  parties_against: string[] | null;
  parties_abstain: string[] | null;
  initiative_external_id: string;
  initiative_number: string | null;
  initiative_type: string | null;
  initiative_title: string | null;
}

function initiativeTypeLabel(
  typeDesc: string | null | undefined,
  typeCode: string | null | undefined
): string | null {
  const desc = cleanText(typeDesc);
  if (desc) return desc;
  const code = cleanText(typeCode);
  switch (code) {
    case 'J':
      return 'Projeto de Lei';
    case 'P':
      return 'Proposta de Lei';
    case 'R':
      return 'Projeto de Resolução';
    case 'S':
      return 'Proposta de Resolução';
    case 'D':
      return 'Projeto de Deliberação';
    case 'A':
      return 'Apreciação Parlamentar';
    case 'I':
      return 'Inquérito Parlamentar';
    default:
      return code;
  }
}

function formatInitiativeRef(
  typeDesc: string | null | undefined,
  typeCode: string | null | undefined,
  number: string | null | undefined
): string | null {
  const label = initiativeTypeLabel(typeDesc, typeCode);
  const num = cleanText(number);
  if (label && num) return `${label} n.º ${num}`;
  if (label) return label;
  if (num) return `Iniciativa n.º ${num}`;
  return null;
}

function buildVoteEntry(
  row: {
    external_id: string;
    voted_at: string;
    result: string | null;
    is_unanimous: boolean | null;
    parties_favor: string[] | null;
    parties_against: string[] | null;
    parties_abstain: string[] | null;
    created_at?: string | null;
    initiativeExternalId: string | null;
    initiativeNumber: string | null;
    initiativeType: string | null;
    initiativeTypeDesc?: string | null;
    initiativeTitle: string | null;
    officialSourceUrl: string | null;
  },
  fallbackUpdated: string
): SortableEntry {
  const titleText = cleanText(row.initiativeTitle) ?? 'Sem título';
  const typeAndNumber = formatInitiativeRef(
    row.initiativeTypeDesc,
    row.initiativeType,
    row.initiativeNumber
  );
  const title = typeAndNumber ? `${typeAndNumber} — ${titleText}` : titleText;

  const hasResult = row.result === 'approved' || row.result === 'rejected';
  const outcome = hasResult ? voteResultLabel(row) : NO_DATA;
  const dateLabel = formatIsoDay(row.voted_at);

  const sides = [
    { label: 'a favor', parties: groupsList(row.parties_favor) },
    { label: 'contra', parties: groupsList(row.parties_against) },
    { label: 'abstenção', parties: groupsList(row.parties_abstain) },
  ].filter((side) => side.parties.length > 0);

  const positions =
    sides.length > 0
      ? sides.map((side) => `${side.label}: ${side.parties.join(', ')}`).join('; ')
      : 'os dados do Parlamento não dizem como votou cada grupo parlamentar';

  const subjectRef = typeAndNumber ? ` sobre ${typeAndNumber}` : '';
  const summary = `Votação a ${dateLabel}${subjectRef}: ${outcome} — ${positions} (posições por grupo parlamentar, ${LEGISLATURE_LABEL}; fonte: ${SOURCE_NAME}).`;

  const updated =
    toAtomTimestamp(row.voted_at) ?? toAtomTimestamp(row.created_at) ?? fallbackUpdated;
  const sortKey = toAtomTimestamp(row.voted_at) ?? '';

  const officialUrl =
    row.officialSourceUrl ??
    (row.initiativeExternalId ? officialInitiativeUrl(row.initiativeExternalId) : OPEN_DATA_URL);

  return {
    sortKey,
    tieKey: `0-votacao-${row.external_id}`,
    entry: {
      id: entryId('votacao', row.external_id),
      title,
      updated,
      pageUrl: siteUrl(`/votacoes/${encodeURIComponent(row.external_id)}`),
      officialUrl,
      summary,
      category: { term: 'votacao', label: 'Votação' },
    },
  };
}

interface InitiativeRow {
  external_id: string;
  title: string;
  number: string | null;
  type: string | null;
  type_desc: string | null;
  status: string | null;
  submitted_at: string | null;
  source_url?: string | null;
  created_at?: string | null;
}

function buildInitiativeEntry(
  row: InitiativeRow,
  fallbackUpdated: string,
  signedBy?: { name: string; party: string | null }
): SortableEntry {
  const typeAndNumber = formatInitiativeRef(row.type_desc, row.type, row.number) ?? 'Iniciativa';
  const titleText = cleanText(row.title) ?? 'Sem título';
  const title = `${typeAndNumber} — ${titleText}`;

  const status = cleanText(row.status) ?? NO_DATA;
  const submittedLabel = formatIsoDay(row.submitted_at);
  const authorClause = signedBy
    ? `, assinada por ${signedBy.name} (${cleanText(signedBy.party) ?? NO_DATA})`
    : '';
  const summary = `Iniciativa (${typeAndNumber})${authorClause}, data de entrada: ${submittedLabel}; última fase registada: ${status} (${LEGISLATURE_LABEL}; fonte: ${SOURCE_NAME}).`;

  const updated =
    toAtomTimestamp(row.submitted_at) ?? toAtomTimestamp(row.created_at) ?? fallbackUpdated;
  const sortKey = toAtomTimestamp(row.submitted_at) ?? '';

  return {
    sortKey,
    tieKey: `1-iniciativa-${row.external_id}`,
    entry: {
      id: entryId('iniciativa', row.external_id),
      title,
      updated,
      pageUrl: siteUrl(`/initiatives/${encodeURIComponent(row.external_id)}/details`),
      officialUrl: cleanText(row.source_url) ?? officialInitiativeUrl(row.external_id),
      summary,
      category: { term: 'iniciativa', label: 'Iniciativa' },
    },
  };
}

interface LawRow {
  external_id: string;
  type: string;
  number: string | null;
  civil_year: number | null;
  title: string;
  text_url: string | null;
  is_published_dr: boolean;
  published_at: string | null;
  dr_number: string | null;
  dr_type: string | null;
  dr_url: string | null;
  dar_published_at: string | null;
  dar_url: string | null;
  activity_date: string | null;
}

function buildLawEntry(row: LawRow, fallbackUpdated: string): SortableEntry {
  const ref = diplomaRef(row);
  const titleText = cleanText(row.title) ?? 'Sem título';
  const title = `${ref} — ${titleText}`;

  const drRef = [cleanText(row.dr_type), row.dr_number ? `n.º ${cleanText(row.dr_number)}` : null]
    .filter(Boolean)
    .join(' ');
  const publishedDate = formatIsoDay(row.published_at ?? row.activity_date);
  const summary = `${ref}, publicada em ${drRef || 'Diário da República'} a ${publishedDate} (${LEGISLATURE_LABEL}; fonte: ${SOURCE_NAME}).`;

  const updated =
    toAtomTimestamp(row.published_at) ?? toAtomTimestamp(row.activity_date) ?? fallbackUpdated;
  const sortKey = toAtomTimestamp(row.published_at ?? row.activity_date) ?? '';

  return {
    sortKey,
    tieKey: `2-diploma-${row.external_id}`,
    entry: {
      id: entryId('diploma', row.external_id),
      title,
      updated,
      pageUrl: siteUrl(`/diplomas/${encodeURIComponent(row.external_id)}`),
      officialUrl:
        cleanText(row.dr_url) ??
        cleanText(row.text_url) ??
        cleanText(row.dar_url) ??
        DIPLOMAS_OPEN_DATA_URL,
      summary,
      category: { term: 'lei', label: 'Lei' },
    },
  };
}

interface DecreeStepRow {
  kind: string;
  date?: string | null;
  court_ruling?: string | null;
  url?: string | null;
}

interface DecreeProcessRow {
  decree_key: string;
  decree_external_id: string | null;
  legislature: number;
  decree_number: string | null;
  title: string | null;
  version: number;
  next_decree_key: string | null;
  law_external_id: string | null;
  initiative_external_ids: string[] | null;
  steps: DecreeStepRow[] | null;
  is_vetoed: boolean;
  is_promulgated: boolean;
  is_awaiting_promulgation: boolean;
  is_confirmed_after_veto: boolean;
  first_step_at: string | null;
  last_step_at: string | null;
}

function vetoStateLabel(row: DecreeProcessRow, steps: readonly DecreeStepRow[]): string {
  const kinds = new Set(steps.map((step) => step.kind));
  if (row.is_confirmed_after_veto) return 'Vetado; confirmado pela Assembleia da República';
  if (row.next_decree_key) return 'Vetado; seguiu-se um novo decreto';
  if (kinds.has('reexamined')) return 'Vetado; reapreciado pela Assembleia da República';
  return 'Vetado; sem reapreciação registada';
}

function buildVetoEntry(row: DecreeProcessRow, fallbackUpdated: string): SortableEntry {
  const steps = Array.isArray(row.steps) ? row.steps : [];
  const initiatives = Array.isArray(row.initiative_external_ids) ? row.initiative_external_ids : [];
  const decreeName = row.decree_number
    ? `Decreto da Assembleia da República n.º ${row.decree_number}/${LEGISLATURE_ROMAN}`
    : `Decreto da Assembleia da República (número: ${NO_DATA})`;
  const titleText = cleanText(row.title);
  const title = titleText ? `${decreeName} — ${titleText}` : decreeName;

  const vetoStep =
    steps.find((step) => step.kind === 'veto_received') ??
    steps.find((step) => step.kind === 'veto_published') ??
    steps.find((step) => step.kind === 'veto_read') ??
    null;

  const vetoDate = vetoStep?.date ?? null;
  const courtRuling = steps.map((step) => cleanText(step.court_ruling)).find(Boolean) ?? null;
  const state = vetoStateLabel(row, steps);
  const rulingClause = courtRuling ? `; acórdão referido: ${courtRuling}` : '';
  const summary = `Veto presidencial registado a ${formatIsoDay(vetoDate)} sobre ${decreeName}; estado: ${state}${rulingClause} (${LEGISLATURE_LABEL}; fonte: ${SOURCE_NAME}).`;

  const updated = toAtomTimestamp(row.last_step_at) ?? toAtomTimestamp(vetoDate) ?? fallbackUpdated;
  const published = toAtomTimestamp(vetoDate) ?? undefined;
  const sortKey = toAtomTimestamp(row.last_step_at ?? vetoDate) ?? '';

  const diplomaRecordId =
    row.decree_external_id && !row.decree_external_id.startsWith('evento-')
      ? row.decree_external_id
      : row.law_external_id;
  const pageUrl = diplomaRecordId
    ? siteUrl(`/diplomas/${encodeURIComponent(diplomaRecordId)}`)
    : initiatives[0]
      ? siteUrl(`/initiatives/${encodeURIComponent(initiatives[0])}/details`)
      : siteUrl('/diplomas?decreto=vetados');

  const officialStepUrl =
    steps
      .filter((step) => step.kind.startsWith('veto_'))
      .map((step) => cleanText(step.url))
      .find(Boolean) ??
    steps.map((step) => cleanText(step.url)).find(Boolean) ??
    null;

  const officialUrl =
    officialStepUrl ??
    (initiatives[0] ? officialInitiativeUrl(initiatives[0]) : INITIATIVES_OPEN_DATA_URL);

  return {
    sortKey,
    tieKey: `3-veto-${row.decree_key}`,
    entry: {
      id: entryId('veto', row.decree_key),
      title,
      updated,
      ...(published && published !== updated ? { published } : {}),
      pageUrl,
      officialUrl,
      summary,
      category: { term: 'veto', label: 'Veto presidencial' },
    },
  };
}

interface QuestionListRow {
  id: string;
  external_id: string;
  number: string;
  legislature_roman: string;
  session: number | null;
  subject: string;
  sent_at: string | null;
  deadline_date: string | null;
  is_extended: boolean;
  answered_at: string | null;
  entity_name: string | null;
  official_url: string;
}

function questionRef(
  row: Pick<QuestionListRow, 'number' | 'legislature_roman' | 'session'>
): string {
  const parts = [row.number, row.legislature_roman, row.session ? String(row.session) : null]
    .filter(Boolean)
    .join('/');
  return parts ? `Pergunta n.º ${parts}` : 'Pergunta';
}

function buildOverdueQuestionEntry(
  row: QuestionListRow,
  entityName: string,
  fallbackUpdated: string
): SortableEntry {
  const ref = questionRef(row);
  const subject = cleanText(row.subject) ?? 'Sem assunto';
  const title = `${ref} — ${subject}`;
  const deadlineClause = row.is_extended
    ? `com prazo prorrogado ultrapassado a ${formatIsoDay(row.deadline_date)}`
    : `com prazo de 30 dias ultrapassado a ${formatIsoDay(row.deadline_date)}`;

  const summary = `${ref} dirigida a ${entityName}, enviada a ${formatIsoDay(row.sent_at)}, ${deadlineClause} e sem resposta registada (${LEGISLATURE_LABEL}; fonte: ${SOURCE_NAME}).`;

  const updated =
    toAtomTimestamp(row.deadline_date) ?? toAtomTimestamp(row.sent_at) ?? fallbackUpdated;
  const published = toAtomTimestamp(row.sent_at) ?? undefined;
  const sortKey = toAtomTimestamp(row.deadline_date ?? row.sent_at) ?? '';

  return {
    sortKey,
    tieKey: `4-pergunta-${row.id}`,
    entry: {
      id: entryId('pergunta', row.id),
      title,
      updated,
      ...(published && published !== updated ? { published } : {}),
      pageUrl: siteUrl(
        `/perguntas?estado=prazo-ultrapassado&entidade=${encodeURIComponent(entityName)}`
      ),
      officialUrl: cleanText(row.official_url) ?? officialQuestionUrl(row.external_id),
      summary,
      category: { term: 'pergunta', label: 'Pergunta ao Governo' },
    },
  };
}

function buildSearchQuestionEntry(
  row: QuestionListRow,
  asOfIso: string,
  fallbackUpdated: string
): SortableEntry {
  const ref = questionRef(row);
  const subject = cleanText(row.subject) ?? 'Sem assunto';
  const title = `${ref} — ${subject}`;
  const entity = cleanText(row.entity_name);
  const entityLabel = entity ?? NO_DATA;

  let statusClause: string;
  if (row.answered_at) {
    statusClause = `respondida a ${formatIsoDay(row.answered_at)}`;
  } else if (row.deadline_date && row.deadline_date < asOfIso) {
    statusClause = `com prazo ultrapassado a ${formatIsoDay(row.deadline_date)} e sem resposta registada`;
  } else {
    statusClause = `a aguardar resposta com prazo a ${formatIsoDay(row.deadline_date)}`;
  }

  const summary = `${ref} dirigida a ${entityLabel}, enviada a ${formatIsoDay(row.sent_at)}, ${statusClause} (${LEGISLATURE_LABEL}; fonte: ${SOURCE_NAME}).`;

  const updated = toAtomTimestamp(row.sent_at) ?? fallbackUpdated;
  const sortKey = toAtomTimestamp(row.sent_at) ?? '';

  return {
    sortKey,
    tieKey: `4-pergunta-${row.id}`,
    entry: {
      id: entryId('pergunta', row.id),
      title,
      updated,
      pageUrl: entity
        ? siteUrl(`/perguntas?entidade=${encodeURIComponent(entity)}`)
        : siteUrl('/perguntas'),
      officialUrl: cleanText(row.official_url) ?? officialQuestionUrl(row.external_id),
      summary,
      category: { term: 'pergunta', label: 'Pergunta ao Governo' },
    },
  };
}

interface PetitionRow {
  external_id: string;
  number: string;
  session: string | null;
  legislature_roman: string;
  subject: string;
  status: string | null;
  entered_at: string | null;
  signatures: number | null;
  updated_at?: string | null;
}

function buildPetitionEntry(row: PetitionRow, fallbackUpdated: string): SortableEntry {
  const code = petitionCode(row);
  const subject = cleanText(row.subject) ?? 'Sem assunto';
  const title = `${code} — ${subject}`;
  const status = cleanText(row.status) ?? NO_DATA;
  const signatures =
    typeof row.signatures === 'number' && Number.isFinite(row.signatures)
      ? NUMBER_FORMAT.format(row.signatures)
      : NO_DATA;

  const summary = `${code}, data de entrada: ${formatIsoDay(row.entered_at)}; estado: ${status}; assinaturas: ${signatures} (${LEGISLATURE_LABEL}; fonte: ${SOURCE_NAME}).`;

  const updated =
    toAtomTimestamp(row.entered_at) ?? toAtomTimestamp(row.updated_at) ?? fallbackUpdated;
  const sortKey = toAtomTimestamp(row.entered_at) ?? '';

  return {
    sortKey,
    tieKey: `5-peticao-${row.external_id}`,
    entry: {
      id: entryId('peticao', row.external_id),
      title,
      updated,
      pageUrl: siteUrl(`/peticoes/${encodeURIComponent(row.external_id)}`),
      officialUrl: officialPetitionUrl(row.external_id),
      summary,
      category: { term: 'peticao', label: 'Petição' },
    },
  };
}

// ---------------------------------------------------------------------------
// 7 Atom feeds
// ---------------------------------------------------------------------------

const VOTE_SELECT =
  'external_id,voted_at,result,is_unanimous,parties_favor,parties_against,parties_abstain,created_at,initiatives!inner(external_id,number,type,type_desc,title,source_url)';

export async function buildVotesFeed(ctx: FeedBuildContext): Promise<AtomFeed> {
  const [result, syncAt] = await Promise.all([
    ctx.client.selectRows<VoteRow>('party_votes', VOTE_SELECT, [
      ['initiatives.legislature', `eq.${LEGISLATURE}`],
      ['order', 'voted_at.desc,initiative_id.asc,external_id.asc'],
      ['limit', String(MAX_ENTRIES)],
    ]),
    loadSyncTimestamp(ctx.client, 'iniciativas'),
  ]);

  const fallback = toAtomTimestamp(syncAt) ?? utcDayStart(ctx.now);
  const entries = sortAndLimit(
    result.rows.map((row) => {
      const ini = unwrapOne(row.initiatives);
      return buildVoteEntry(
        {
          external_id: row.external_id,
          voted_at: row.voted_at,
          result: row.result,
          is_unanimous: row.is_unanimous,
          parties_favor: row.parties_favor,
          parties_against: row.parties_against,
          parties_abstain: row.parties_abstain,
          created_at: row.created_at,
          initiativeExternalId: ini?.external_id ?? null,
          initiativeNumber: ini?.number ?? null,
          initiativeType: ini?.type ?? null,
          initiativeTypeDesc: ini?.type_desc ?? null,
          initiativeTitle: ini?.title ?? null,
          officialSourceUrl: cleanText(ini?.source_url),
        },
        fallback
      );
    })
  );

  const selfUrl = siteUrl('/feeds/votacoes');
  return {
    id: selfUrl,
    title: `Votações em plenário — ${SITE_NAME}`,
    subtitle: `Votações em plenário da ${LEGISLATURE_LABEL}, registadas por grupo parlamentar. Fonte: ${SOURCE_NAME}.`,
    updated: resolveFeedUpdated(entries, syncAt, ctx.now),
    selfUrl,
    alternateUrl: siteUrl('/votacoes'),
    entries,
  };
}

const THEME_VOTE_SELECT =
  'external_id,voted_at,result,is_unanimous,parties_favor,parties_against,parties_abstain,initiative_external_id,initiative_number,initiative_type,initiative_title';
const THEME_INITIATIVE_SELECT = 'external_id,number,type,type_desc,title,status,submitted_at';

export async function buildThemeFeed(themeId: string, ctx: FeedBuildContext): Promise<AtomFeed> {
  const theme = getFeedThemeInfo(themeId);
  if (!theme) throw new FeedNotFoundError('Tema não encontrado. Consulta /feeds/index.json.');

  const [votesRes, initiativesRes, syncAt] = await Promise.all([
    ctx.client.selectRows<ThemeVoteRow>('theme_vote_items', THEME_VOTE_SELECT, [
      ['theme', `eq.${themeId}`],
      ['legislature', `eq.${LEGISLATURE}`],
      ['order', 'voted_at.desc,external_id.desc'],
      ['limit', String(MAX_ENTRIES)],
    ]),
    ctx.client.selectRows<InitiativeRow>('theme_initiative_items', THEME_INITIATIVE_SELECT, [
      ['theme', `eq.${themeId}`],
      ['legislature', `eq.${LEGISLATURE}`],
      ['order', 'submitted_at.desc.nullslast,external_id.desc'],
      ['limit', String(MAX_ENTRIES)],
    ]),
    loadSyncTimestamp(ctx.client, 'iniciativas'),
  ]);

  const fallback = toAtomTimestamp(syncAt) ?? utcDayStart(ctx.now);
  const combined: SortableEntry[] = [
    ...votesRes.rows.map((row) =>
      buildVoteEntry(
        {
          external_id: row.external_id,
          voted_at: row.voted_at,
          result: row.result,
          is_unanimous: row.is_unanimous,
          parties_favor: row.parties_favor,
          parties_against: row.parties_against,
          parties_abstain: row.parties_abstain,
          initiativeExternalId: row.initiative_external_id,
          initiativeNumber: row.initiative_number,
          initiativeType: row.initiative_type,
          initiativeTitle: row.initiative_title,
          officialSourceUrl: null,
        },
        fallback
      )
    ),
    ...initiativesRes.rows.map((row) => buildInitiativeEntry(row, fallback)),
  ];

  const entries = sortAndLimit(combined);
  const selfUrl = siteUrl(`/feeds/temas/${encodeURIComponent(themeId)}`);
  return {
    id: selfUrl,
    title: `${theme.name}: votações e iniciativas — ${SITE_NAME}`,
    subtitle: `Votações em plenário (por grupo parlamentar) e iniciativas sobre ${theme.name} na ${LEGISLATURE_LABEL}. Fonte: ${SOURCE_NAME}.`,
    updated: resolveFeedUpdated(entries, syncAt, ctx.now),
    selfUrl,
    alternateUrl: siteUrl(`/temas/${encodeURIComponent(themeId)}`),
    entries,
  };
}

const LAW_SELECT =
  'external_id,type,number,civil_year,title,text_url,is_published_dr,published_at,dr_number,dr_type,dr_url,dar_published_at,dar_url,activity_date';

export async function buildLawsFeed(ctx: FeedBuildContext): Promise<AtomFeed> {
  const [result, syncAt] = await Promise.all([
    ctx.client.selectRows<LawRow>('diplomas', LAW_SELECT, [
      ['legislature', `eq.${LEGISLATURE}`],
      ['superseded_by_external_id', 'is.null'],
      ['is_published_dr', 'eq.true'],
      ['type', 'in.("Lei","Lei Orgânica")'],
      ['order', 'published_at.desc.nullslast,activity_date.desc.nullslast,external_id.desc'],
      ['limit', String(MAX_ENTRIES)],
    ]),
    loadSyncTimestamp(ctx.client, 'diplomas'),
  ]);

  const fallback = toAtomTimestamp(syncAt) ?? utcDayStart(ctx.now);
  const entries = sortAndLimit(result.rows.map((row) => buildLawEntry(row, fallback)));

  const selfUrl = siteUrl('/feeds/leis');
  return {
    id: selfUrl,
    title: `Novas leis publicadas — ${SITE_NAME}`,
    subtitle: `Leis e leis orgânicas da ${LEGISLATURE_LABEL} publicadas em Diário da República. Fonte: ${SOURCE_NAME}.`,
    updated: resolveFeedUpdated(entries, syncAt, ctx.now),
    selfUrl,
    alternateUrl: siteUrl('/diplomas?tipo=Lei'),
    entries,
  };
}

const DECREE_SELECT =
  'decree_key,decree_external_id,legislature,decree_number,title,version,next_decree_key,law_external_id,initiative_external_ids,steps,is_vetoed,is_promulgated,is_awaiting_promulgation,is_confirmed_after_veto,first_step_at,last_step_at';

export async function buildVetoesFeed(ctx: FeedBuildContext): Promise<AtomFeed> {
  const [result, syncAt] = await Promise.all([
    ctx.client.selectRows<DecreeProcessRow>('decree_processes', DECREE_SELECT, [
      ['legislature', `eq.${LEGISLATURE}`],
      ['is_vetoed', 'eq.true'],
      ['order', 'last_step_at.desc.nullslast,decree_key.desc'],
      ['limit', String(MAX_ENTRIES)],
    ]),
    loadSyncTimestamp(ctx.client, 'iniciativas'),
  ]);

  const fallback = toAtomTimestamp(syncAt) ?? utcDayStart(ctx.now);
  const entries = sortAndLimit(result.rows.map((row) => buildVetoEntry(row, fallback)));

  const selfUrl = siteUrl('/feeds/vetos');
  return {
    id: selfUrl,
    title: `Vetos presidenciais — ${SITE_NAME}`,
    subtitle: `Decretos da Assembleia da República vetados pelo Presidente da República na ${LEGISLATURE_LABEL}. Fonte: ${SOURCE_NAME}.`,
    updated: resolveFeedUpdated(entries, syncAt, ctx.now),
    selfUrl,
    alternateUrl: siteUrl('/diplomas?decreto=vetados'),
    entries,
  };
}

interface QuestionsSummaryPayload {
  byMinistry?: Array<{
    entityName?: unknown;
  }>;
}

async function fetchMinistries(
  client: FeedRestClient,
  asOfIso: string
): Promise<{ ministries: string[]; missing: boolean }> {
  const { data, missing } = await client.callRpc<QuestionsSummaryPayload>(
    'get_government_questions_summary',
    [
      ['p_legislature', String(LEGISLATURE)],
      ['p_as_of', asOfIso],
    ]
  );
  if (missing) return { ministries: [], missing: true };
  const raw = Array.isArray(data?.byMinistry) ? data.byMinistry : [];
  const ministries = raw
    .map((item) => (typeof item?.entityName === 'string' ? item.entityName.trim() : ''))
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, 'pt-PT'));
  return { ministries, missing: false };
}

const QUESTION_SELECT =
  'id,external_id,number,legislature_roman,session,subject,sent_at,deadline_date,is_extended,answered_at,entity_name,official_url';

export async function buildOverdueQuestionsFeed(
  slug: string,
  ctx: FeedBuildContext
): Promise<AtomFeed> {
  const asOfIso = todayUtcIso(ctx.now);
  const { ministries, missing } = await fetchMinistries(ctx.client, asOfIso);
  if (missing) {
    throw new FeedBackendError(503);
  }
  const entityName = ministries.find((name) => ministrySlug(name) === slug);

  if (!entityName) {
    throw new FeedNotFoundError(
      'Ministério ou entidade não encontrado. Consulta /feeds/index.json.'
    );
  }

  const [result, syncAt] = await Promise.all([
    ctx.client.selectRows<QuestionListRow>('government_question_list_items', QUESTION_SELECT, [
      ['legislature', `eq.${LEGISLATURE}`],
      ['entity_name', `eq.${entityName}`],
      ['answered_at', 'is.null'],
      ['deadline_date', `lt.${asOfIso}`],
      ['order', 'deadline_date.desc,sent_at.desc,id.asc'],
      ['limit', String(MAX_ENTRIES)],
    ]),
    loadSyncTimestamp(ctx.client, 'requerimentos'),
  ]);

  const fallback = toAtomTimestamp(syncAt) ?? utcDayStart(ctx.now);
  const entries = sortAndLimit(
    result.rows.map((row) => buildOverdueQuestionEntry(row, entityName, fallback))
  );

  const selfUrl = siteUrl(`/feeds/perguntas/prazo-ultrapassado/${encodeURIComponent(slug)}`);
  return {
    id: selfUrl,
    title: `Perguntas com prazo ultrapassado: ${entityName} — ${SITE_NAME}`,
    subtitle: `Perguntas escritas dos deputados dirigidas a ${entityName} na ${LEGISLATURE_LABEL} sem resposta após o prazo de 30 dias (ou prazo prorrogado). Fonte: ${SOURCE_NAME}.`,
    updated: resolveFeedUpdated(entries, syncAt, ctx.now),
    selfUrl,
    alternateUrl: siteUrl(
      `/perguntas?estado=prazo-ultrapassado&entidade=${encodeURIComponent(entityName)}`
    ),
    entries,
  };
}

interface DeputyRow {
  id: string;
  name: string;
  short_name: string | null;
  party_acronym: string | null;
  district_name: string | null;
}

const DEPUTY_SELECT = 'id,name,short_name,party_acronym,district_name';
const DEPUTY_INITIATIVE_SELECT =
  'external_id,title,number,type,type_desc,status,submitted_at,source_url,created_at,initiative_authors!inner(deputy_id)';

export async function buildDeputyInitiativesFeed(
  deputyId: string,
  ctx: FeedBuildContext
): Promise<AtomFeed> {
  const deputyRes = await ctx.client.selectRows<DeputyRow>('deputy_details', DEPUTY_SELECT, [
    ['id', `eq.${deputyId}`],
    ['limit', '1'],
  ]);
  const deputy = deputyRes.rows[0];
  if (!deputy) {
    throw new FeedNotFoundError('Deputado não encontrado.');
  }

  const [initiativesRes, syncAt] = await Promise.all([
    ctx.client.selectRows<InitiativeRow>('initiatives', DEPUTY_INITIATIVE_SELECT, [
      ['legislature', `eq.${LEGISLATURE}`],
      ['initiative_authors.deputy_id', `eq.${deputy.id}`],
      ['order', 'submitted_at.desc.nullslast,created_at.desc,id.asc'],
      ['limit', String(MAX_ENTRIES)],
    ]),
    loadSyncTimestamp(ctx.client, 'iniciativas'),
  ]);

  const deputyName = cleanText(deputy.short_name) ?? cleanText(deputy.name) ?? NO_DATA;
  const partySuffix = cleanText(deputy.party_acronym)
    ? ` (${cleanText(deputy.party_acronym)})`
    : '';
  const fallback = toAtomTimestamp(syncAt) ?? utcDayStart(ctx.now);
  const entries = sortAndLimit(
    initiativesRes.rows.map((row) =>
      buildInitiativeEntry(row, fallback, { name: deputyName, party: deputy.party_acronym })
    )
  );

  const selfUrl = siteUrl(`/feeds/deputado/${encodeURIComponent(deputy.id)}/iniciativas`);
  return {
    id: selfUrl,
    title: `Iniciativas de ${deputyName}${partySuffix} — ${SITE_NAME}`,
    subtitle: `Iniciativas legislativas da ${LEGISLATURE_LABEL} assinadas por ${deputyName}${partySuffix}. Fonte: ${SOURCE_NAME}.`,
    updated: resolveFeedUpdated(entries, syncAt, ctx.now),
    selfUrl,
    alternateUrl: siteUrl(`/deputado/${encodeURIComponent(deputy.id)}`),
    entries,
  };
}

function searchWordPatterns(query: string): string[] {
  const seen = new Set<string>();
  const patterns: string[] = [];
  for (const raw of query.split(/\s+/)) {
    const key = fold(raw);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    patterns.push(accentInsensitivePattern(raw));
    if (patterns.length >= MAX_SEARCH_WORDS) break;
  }
  return patterns;
}

const INITIATIVE_SEARCH_SELECT =
  'external_id,title,number,type,type_desc,status,submitted_at,source_url,created_at';
// `author` is intentionally omitted: a petitioner is a private citizen.
const PETITION_SEARCH_SELECT =
  'external_id,number,session,legislature_roman,subject,status,entered_at,signatures,updated_at';

export async function buildSearchFeed(query: string, ctx: FeedBuildContext): Promise<AtomFeed> {
  const patterns = searchWordPatterns(query);
  const asOfIso = todayUtcIso(ctx.now);

  const wordParams = (column: string): QueryParam[] =>
    patterns.map((pattern) => [column, `imatch.${pattern}`]);

  const [votesRes, initiativesRes, petitionsRes, questionsRes, syncAt] = await Promise.all([
    ctx.client.selectRows<VoteRow>('party_votes', VOTE_SELECT, [
      ['initiatives.legislature', `eq.${LEGISLATURE}`],
      ...wordParams('initiatives.title'),
      ['order', 'voted_at.desc,initiative_id.asc,external_id.asc'],
      ['limit', String(MAX_ENTRIES)],
    ]),
    ctx.client.selectRows<InitiativeRow>('initiatives', INITIATIVE_SEARCH_SELECT, [
      ['legislature', `eq.${LEGISLATURE}`],
      ...wordParams('title'),
      ['order', 'submitted_at.desc.nullslast,created_at.desc,id.asc'],
      ['limit', String(MAX_ENTRIES)],
    ]),
    ctx.client.selectRows<PetitionRow>('petitions', PETITION_SEARCH_SELECT, [
      ['legislature', `eq.${LEGISLATURE}`],
      ...wordParams('subject'),
      ['order', 'entered_at.desc.nullslast,external_id.desc'],
      ['limit', String(MAX_ENTRIES)],
    ]),
    ctx.client.selectRows<QuestionListRow>('government_question_list_items', QUESTION_SELECT, [
      ['legislature', `eq.${LEGISLATURE}`],
      ...wordParams('subject'),
      ['order', 'sent_at.desc,id.asc'],
      ['limit', String(MAX_ENTRIES)],
    ]),
    loadSyncTimestamp(ctx.client, null),
  ]);

  const fallback = toAtomTimestamp(syncAt) ?? utcDayStart(ctx.now);
  const combined: SortableEntry[] = [
    ...votesRes.rows.map((row) => {
      const ini = unwrapOne(row.initiatives);
      return buildVoteEntry(
        {
          external_id: row.external_id,
          voted_at: row.voted_at,
          result: row.result,
          is_unanimous: row.is_unanimous,
          parties_favor: row.parties_favor,
          parties_against: row.parties_against,
          parties_abstain: row.parties_abstain,
          created_at: row.created_at,
          initiativeExternalId: ini?.external_id ?? null,
          initiativeNumber: ini?.number ?? null,
          initiativeType: ini?.type ?? null,
          initiativeTypeDesc: ini?.type_desc ?? null,
          initiativeTitle: ini?.title ?? null,
          officialSourceUrl: cleanText(ini?.source_url),
        },
        fallback
      );
    }),
    ...initiativesRes.rows.map((row) => buildInitiativeEntry(row, fallback)),
    ...petitionsRes.rows.map((row) => buildPetitionEntry(row, fallback)),
    ...questionsRes.rows.map((row) => buildSearchQuestionEntry(row, asOfIso, fallback)),
  ];

  const entries = sortAndLimit(combined);
  const selfUrl = siteUrl(`/feeds/pesquisa?q=${encodeURIComponent(query)}`);
  return {
    id: selfUrl,
    title: `Pesquisa «${query}» — ${SITE_NAME}`,
    subtitle: `Votações, iniciativas, petições e perguntas ao Governo da ${LEGISLATURE_LABEL} com «${query}» no título. Fonte: ${SOURCE_NAME}.`,
    updated: resolveFeedUpdated(entries, syncAt, ctx.now),
    selfUrl,
    alternateUrl: siteUrl('/initiatives'),
    entries,
  };
}

// ---------------------------------------------------------------------------
// Machine-readable feed index (/feeds/index.json)
// ---------------------------------------------------------------------------

export interface FeedIndexDocument {
  site: string;
  base_url: string;
  legislature: string;
  format: string;
  max_entries: number;
  updated_at: string;
  source: {
    name: string;
    url: string;
  };
  rules: string[];
  feeds: Array<{
    id: string;
    title: string;
    description: string;
    url: string;
    page_url: string;
    content_type: string;
  }>;
  themes: Array<{
    id: string;
    name: string;
    description: string;
    url: string;
    page_url: string;
  }>;
  ministries: Array<{
    slug: string;
    name: string;
    url: string;
    page_url: string;
  }>;
  templates: Array<{
    id: string;
    title: string;
    description: string;
    url_template: string;
    parameters: Record<string, string>;
  }>;
}

export async function buildFeedIndex(
  ctx: FeedBuildContext
): Promise<{ document: FeedIndexDocument; complete: boolean }> {
  const asOfIso = todayUtcIso(ctx.now);
  let ministryNames: string[] = [];
  let syncAt: string | null = null;
  let complete = true;

  try {
    const [{ ministries, missing }, latestSync] = await Promise.all([
      fetchMinistries(ctx.client, asOfIso),
      loadSyncTimestamp(ctx.client, null),
    ]);
    ministryNames = ministries;
    syncAt = latestSync;
    if (missing) complete = false;
  } catch {
    complete = false;
  }

  const themes = [
    ...Object.entries(THEME_TEXT).map(([id, info]) => ({
      id,
      name: info.name,
      description: info.description,
      url: siteUrl(`/feeds/temas/${id}`),
      page_url: siteUrl(`/temas/${id}`),
    })),
    {
      id: OTHER_THEME_ID,
      name: OTHER_THEME_INFO.name,
      description: OTHER_THEME_INFO.description,
      url: siteUrl(`/feeds/temas/${OTHER_THEME_ID}`),
      page_url: siteUrl(`/temas/${OTHER_THEME_ID}`),
    },
  ];

  const ministries = ministryNames.map((name) => {
    const slug = ministrySlug(name);
    return {
      slug,
      name,
      url: siteUrl(`/feeds/perguntas/prazo-ultrapassado/${slug}`),
      page_url: siteUrl(
        `/perguntas?estado=prazo-ultrapassado&entidade=${encodeURIComponent(name)}`
      ),
    };
  });

  const document: FeedIndexDocument = {
    site: SITE_NAME,
    base_url: BASE_URL,
    legislature: LEGISLATURE_LABEL,
    format: 'application/atom+xml',
    max_entries: MAX_ENTRIES,
    updated_at: toAtomTimestamp(syncAt) ?? utcDayStart(ctx.now),
    source: {
      name: `${SOURCE_NAME} — Dados Abertos`,
      url: OPEN_DATA_URL,
    },
    rules: [
      'Só factos, com ligação à página do site e ao registo oficial.',
      'As votações são registadas por grupo parlamentar, nunca atribuídas a um deputado.',
      'Sem notas, classificações, pontuações ou rankings.',
      'Os valores em falta aparecem como «sem dados», nunca como zero.',
      'Os termos de pesquisa nunca são registados nem enviados para ferramentas de medição.',
    ],
    feeds: [
      {
        id: 'votacoes',
        title: 'Votações em plenário',
        description: `Todas as votações em plenário da ${LEGISLATURE_LABEL}, com o resultado e a posição de cada grupo parlamentar.`,
        url: siteUrl('/feeds/votacoes'),
        page_url: siteUrl('/votacoes'),
        content_type: 'application/atom+xml; charset=utf-8',
      },
      {
        id: 'leis',
        title: 'Novas leis publicadas',
        description: `Leis e leis orgânicas da ${LEGISLATURE_LABEL} publicadas em Diário da República.`,
        url: siteUrl('/feeds/leis'),
        page_url: siteUrl('/diplomas?tipo=Lei'),
        content_type: 'application/atom+xml; charset=utf-8',
      },
      {
        id: 'vetos',
        title: 'Vetos presidenciais',
        description: `Decretos da Assembleia da República vetados pelo Presidente da República na ${LEGISLATURE_LABEL}.`,
        url: siteUrl('/feeds/vetos'),
        page_url: siteUrl('/diplomas?decreto=vetados'),
        content_type: 'application/atom+xml; charset=utf-8',
      },
    ],
    themes,
    ministries,
    templates: [
      {
        id: 'tema',
        title: 'Votações e iniciativas de um tema',
        description: 'Votações em plenário e iniciativas classificadas num tema publicado.',
        url_template: `${BASE_URL}/feeds/temas/{id}`,
        parameters: {
          id: 'Identificador de um tema da lista «themes» (por exemplo, habitacao ou saude).',
        },
      },
      {
        id: 'perguntas_prazo_ultrapassado',
        title: 'Perguntas a um ministério com prazo de 30 dias ultrapassado',
        description:
          'Perguntas escritas dirigidas a uma entidade do Governo sem resposta depois do prazo de 30 dias (ou prazo prorrogado).',
        url_template: `${BASE_URL}/feeds/perguntas/prazo-ultrapassado/{ministerio}`,
        parameters: {
          ministerio:
            'Slug de uma entidade da lista «ministries» (por exemplo, ministra-da-saude).',
        },
      },
      {
        id: 'deputado_iniciativas',
        title: 'Iniciativas de um deputado',
        description: `Iniciativas legislativas da ${LEGISLATURE_LABEL} assinadas por um deputado.`,
        url_template: `${BASE_URL}/feeds/deputado/{id}/iniciativas`,
        parameters: {
          id: 'UUID do deputado, tal como aparece em /deputado/{id}.',
        },
      },
      {
        id: 'pesquisa',
        title: 'Pesquisa por palavras no título',
        description:
          'Votações, iniciativas, petições e perguntas ao Governo cujos títulos contêm as palavras indicadas, sem distinguir acentos.',
        url_template: `${BASE_URL}/feeds/pesquisa?q={q}`,
        parameters: {
          q: `Texto de pesquisa entre ${MIN_SEARCH_LENGTH} e ${MAX_SEARCH_LENGTH} caracteres, nunca registado.`,
        },
      },
    ],
  };

  return { document, complete };
}
