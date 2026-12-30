import {
  COMMITTEE_RULES,
  CURRENT_LEGISLATURE_LABEL,
  getTheme,
  MINISTRY_RULES,
  type OfficialRule,
  OTHER_THEME,
  OTHER_THEME_NAME,
  THEMES,
  type Theme,
} from 'shared';
import type { AgendaEvent } from '@/services/agenda/agenda';
import type { DiplomaListItem } from '@/services/diplomas/diplomas';
import type { PetitionListItem } from '@/services/petitions/petitions';
import type { VoteResult } from '@/services/votes/votes';

export const THEMES_OPEN_DATA_URL = 'https://www.parlamento.pt/Cidadania/Paginas/DadosAbertos.aspx';
export const THEMES_METHODOLOGY_PATH = '/metodologia#temas';
export const THEME_PAGE_SIZE = 30;

/** What a theme page lists, in the order it lists it. */
export const THEME_KINDS = [
  { id: 'votes', param: 'votacoes', label: 'Votações', view: 'theme_vote_items' },
  { id: 'initiatives', param: 'iniciativas', label: 'Iniciativas', view: 'theme_initiative_items' },
  { id: 'diplomas', param: 'diplomas', label: 'Diplomas', view: 'theme_diploma_items' },
  { id: 'agenda', param: 'agenda', label: 'Agenda', view: 'theme_agenda_items' },
  { id: 'petitions', param: 'peticoes', label: 'Petições', view: 'theme_petition_items' },
  { id: 'questions', param: 'perguntas', label: 'Perguntas', view: 'theme_question_items' },
] as const;

export type ThemeKind = (typeof THEME_KINDS)[number]['id'];

/** The kinds that are counted per theme. The agenda is a list of what is coming, not a total. */
export const COUNTED_KINDS = [
  'initiatives',
  'votes',
  'diplomas',
  'petitions',
  'questions',
] as const;
export type CountedKind = (typeof COUNTED_KINDS)[number];

export const COUNT_LABELS: Record<CountedKind, { one: string; many: string; scope: string }> = {
  initiatives: {
    one: 'iniciativa',
    many: 'iniciativas',
    scope: 'Iniciativas apresentadas',
  },
  votes: { one: 'votação', many: 'votações', scope: 'Votações realizadas sobre essas iniciativas' },
  diplomas: {
    one: 'diploma publicado',
    many: 'diplomas publicados',
    scope: 'Diplomas publicados em Diário da República',
  },
  petitions: { one: 'petição', many: 'petições', scope: 'Petições entradas' },
  questions: { one: 'pergunta', many: 'perguntas', scope: 'Perguntas enviadas ao Governo' },
};

export interface ThemeCountsRow {
  theme: string;
  legislature: number;
  initiatives: number;
  votes: number;
  diplomas: number;
  petitions: number;
  questions: number;
  classified_at: string | null;
}

export type ThemeCounts = Record<CountedKind, number | null>;

export interface ThemeCountsSummary {
  /** Counts per theme id, `outros` included. `null` means that kind has no data at all. */
  byTheme: Map<string, ThemeCounts>;
  /** When the themes were last computed. */
  classifiedAt: string | null;
}

const NO_COUNTS: ThemeCounts = {
  initiatives: null,
  votes: null,
  diplomas: null,
  petitions: null,
  questions: null,
};

/**
 * A kind with no item in any theme, "outros" included, was never classified: its counts are
 * unknown, not zero. Once a kind has data, a theme without rows of it really has none.
 */
export function summariseThemeCounts(rows: ThemeCountsRow[]): ThemeCountsSummary | null {
  if (rows.length === 0) return null;

  const known = Object.fromEntries(
    COUNTED_KINDS.map((kind) => [kind, rows.some((row) => Number(row[kind]) > 0)])
  ) as Record<CountedKind, boolean>;

  const byTheme = new Map<string, ThemeCounts>();
  for (const id of [...THEMES.map((theme) => theme.id), OTHER_THEME]) {
    const row = rows.find((candidate) => candidate.theme === id);
    byTheme.set(
      id,
      Object.fromEntries(
        COUNTED_KINDS.map((kind) => [kind, known[kind] ? Number(row?.[kind] ?? 0) : null])
      ) as ThemeCounts
    );
  }

  const dates = rows.map((row) => row.classified_at).filter((date): date is string => !!date);
  return { byTheme, classifiedAt: dates.sort()[dates.length - 1] ?? null };
}

export function countsOf(summary: ThemeCountsSummary | null | undefined, theme: string) {
  return summary?.byTheme.get(theme) ?? NO_COUNTS;
}

const numberFormat = new Intl.NumberFormat('pt-PT');

/** "1 234", or "sem dados" when the value is unknown. Never zero for unknown. */
export function formatThemeCount(count: number | null | undefined): string {
  return count === null || count === undefined ? 'sem dados' : numberFormat.format(count);
}

export function themePath(id: string): string {
  return `/temas/${encodeURIComponent(id)}`;
}

export interface ThemeInfo {
  id: string;
  name: string;
  description: string;
  keywords: readonly string[];
}

const OTHER_INFO: ThemeInfo = {
  id: OTHER_THEME,
  name: OTHER_THEME_NAME,
  description:
    'O que não foi enviado a uma comissão ou a um ministério com tema atribuído e cujo título não tem nenhuma das palavras das listas.',
  keywords: [],
};

/** A theme by the id in the address, the catch-all included. */
export function findThemeInfo(id: string | null | undefined): ThemeInfo | undefined {
  if (id === OTHER_THEME) return OTHER_INFO;
  const theme: Theme | undefined = getTheme(id);
  return theme;
}

export interface ThemeRuleSource {
  /** The committee, or the Government portfolio. */
  name: string;
  /** The other themes this same body gives; the title then chooses among them. */
  sharedWith: string[];
  /** True when this theme is the one the body gives if the title names none. */
  isFallback: boolean;
}

function sourcesFor<T extends OfficialRule>(
  theme: string,
  rules: T[],
  nameOf: (rule: T) => string
): ThemeRuleSource[] {
  return rules
    .filter((rule) => (rule.themes as string[]).includes(theme))
    .map((rule) => ({
      name: nameOf(rule),
      sharedWith: rule.themes.filter((other) => other !== theme).map(nameOfTheme),
      isFallback: rule.otherwise === theme,
    }));
}

function nameOfTheme(id: string): string {
  return findThemeInfo(id)?.name ?? id;
}

/** The exact rule of one theme: which committees, which portfolios, which words. */
export function themeRule(theme: string) {
  return {
    committees: sourcesFor(theme, COMMITTEE_RULES, (rule) => rule.name),
    portfolios: sourcesFor(theme, MINISTRY_RULES, (rule) => rule.portfolio),
    keywords: findThemeInfo(theme)?.keywords ?? [],
  };
}

function ruleCell(rule: OfficialRule): string {
  const names = rule.themes.map(nameOfTheme);
  if (!rule.otherwise) return names.join(', ');
  return `${names.join(' ou ')}, conforme as palavras do título. Sem nenhuma dessas palavras: ${nameOfTheme(rule.otherwise)}`;
}

/** The whole published table, as Markdown for the methodology page. Built from the rule itself. */
export function themesMethodologyMarkdown(): string {
  const committees = COMMITTEE_RULES.map((rule) => `| ${rule.name} | ${ruleCell(rule)} |`);
  const portfolios = MINISTRY_RULES.map((rule) => `| ${rule.portfolio} | ${ruleCell(rule)} |`);
  const keywords = THEMES.map((theme) => `| ${theme.name} | ${theme.keywords.join(', ')} |`);

  return `## Temas

As páginas de [temas](/temas) juntam iniciativas, votações, diplomas, petições, perguntas ao Governo e reuniões da agenda por assunto. O tema de cada registo vem de uma regra fixa, igual para todos os partidos, aplicada por um programa. Ninguém escolhe à mão o tema de um registo e não é usado nenhum modelo de inteligência artificial.

**Primeiro, o sinal oficial.** Uma iniciativa recebe o tema da comissão parlamentar competente para a apreciar (uma comissão que só dá parecer não conta). Uma petição recebe o tema das comissões a que foi enviada. Uma pergunta recebe o tema do membro do Governo a quem foi dirigida; um secretário de Estado segue a regra da sua pasta.

**Depois, as palavras do título.** Cada tema tem uma lista curta de palavras e expressões. Se o título ou o assunto tiver uma delas, o registo recebe também esse tema. As palavras são procuradas inteiras, sem distinguir maiúsculas nem acentos: «renda» não encontra «rendas», por isso os plurais estão na lista.

**Comissões e ministérios com vários assuntos.** Quando uma comissão trata de mais de um tema (por exemplo, habitação e transportes), são as palavras do título que escolhem entre eles. Se o título não tiver nenhuma, aplica-se o tema indicado na tabela.

**O que herda o tema.** Uma votação tem os temas da iniciativa votada. Um diploma tem os temas das iniciativas que lhe deram origem, mais os que o seu título indicar. Uma reunião de comissão na agenda tem todos os temas dessa comissão e os das iniciativas que a agenda refere.

**Vários temas e nenhum tema.** Um registo pode ter mais de um tema e conta em cada um deles, por isso a soma dos temas é maior do que o total de registos. O Orçamento do Estado é enviado a todas as comissões e aparece em todos os temas com comissão. O que não recebe nenhum tema fica em «${OTHER_THEME_NAME}», é contado e pode ser consultado.

**O que isto não mede.** O tema diz de que assunto trata um registo, não diz se é bom ou mau nem quem se preocupa mais com o assunto. Não há contagens por partido nas páginas de temas. A regra pode errar: um título pode usar uma palavra noutro sentido. A lista de palavras e as tabelas abaixo são a regra completa e estão no [código aberto](https://github.com/bcamarneiro/debaixo-dolho/blob/main/packages/shared/src/themes.ts).

### Comissões parlamentares da ${CURRENT_LEGISLATURE_LABEL}

| Comissão | Tema |
|---|---|
${committees.join('\n')}

### Pastas do Governo

| Pasta do ministro ou secretário de Estado | Tema |
|---|---|
${portfolios.join('\n')}

As perguntas dirigidas ao Primeiro-Ministro, ao Ministro da Presidência e ao Ministro dos Assuntos Parlamentares não têm tema oficial: só as palavras do assunto contam.

### Palavras e expressões por tema

| Tema | Palavras e expressões procuradas no título |
|---|---|
${keywords.join('\n')}
`;
}

// ---------------------------------------------------------------------------
// Rows of the per-theme list views
// ---------------------------------------------------------------------------

export interface ThemeVoteRow {
  external_id: string;
  session_number: number | null;
  voted_at: string;
  result: VoteResult;
  is_unanimous: boolean;
  parties_favor: string[] | null;
  parties_against: string[] | null;
  parties_abstain: string[] | null;
  initiative_external_id: string;
  initiative_number: string | null;
  initiative_type: string | null;
  initiative_title: string | null;
}

export interface ThemeInitiativeRow {
  external_id: string;
  number: string | null;
  type: string | null;
  type_desc: string | null;
  title: string;
  status: string | null;
  submitted_at: string | null;
  has_vote: boolean;
}

export type ThemeDiplomaRow = Pick<
  DiplomaListItem,
  | 'external_id'
  | 'type'
  | 'number'
  | 'civil_year'
  | 'title'
  | 'is_published_dr'
  | 'published_at'
  | 'dr_url'
>;

export type ThemeAgendaRow = Pick<
  AgendaEvent,
  | 'external_id'
  | 'event_date'
  | 'start_time'
  | 'all_day'
  | 'title'
  | 'subtitle'
  | 'event_type'
  | 'committee'
  | 'official_url'
>;

export type ThemePetitionRow = Pick<
  PetitionListItem,
  | 'external_id'
  | 'number'
  | 'session'
  | 'legislature_roman'
  | 'subject'
  | 'status'
  | 'entered_at'
  | 'signatures'
>;

export interface ThemeQuestionRow {
  external_id: string;
  number: string;
  legislature_roman: string;
  session: number | null;
  subject: string;
  submitted_at: string | null;
  official_url: string;
  entity_names: string[] | null;
}

export interface ThemeRowByKind {
  votes: ThemeVoteRow;
  initiatives: ThemeInitiativeRow;
  diplomas: ThemeDiplomaRow;
  agenda: ThemeAgendaRow;
  petitions: ThemePetitionRow;
  questions: ThemeQuestionRow;
}

/** The theme of one item, as stored: which body gave it and which word confirmed it. */
export interface ItemTheme {
  theme: string;
  official_signal: string | null;
  keyword: string | null;
}

/** Stored themes in the alphabetical order of the list, the catch-all last. */
export function sortItemThemes(themes: ItemTheme[]): ItemTheme[] {
  const order = new Map<string, number>(THEMES.map((theme, index) => [theme.id, index]));
  return themes
    .filter((item) => findThemeInfo(item.theme))
    .sort((a, b) => (order.get(a.theme) ?? 999) - (order.get(b.theme) ?? 999));
}
