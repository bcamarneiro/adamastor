import { isValidIsoWeek } from '@/lib/share/isoWeek';
import type { PartyVote } from '@/services/votes/votes';

export const MAX_WEEK_VOTES = 5;
export const MAX_WEEK_AGENDA_ITEMS = 10;

export const WEEK_VOTE_RULE_TEXT =
  'Até 5 votações desta semana, escolhidas por uma regra fixa: primeiro as votações finais globais (iniciativas com essa fase registada), depois as mais recentes; em caso de empate, pelo identificador oficial.';

export const WEEK_VOTE_SCOPE_NOTE =
  'As votações são registadas por grupo parlamentar, não por deputado nem por círculo eleitoral. O voto individual só é público em votações nominais.';

export interface WeekVoteRow extends PartyVote {
  initiatives: {
    external_id: string;
    number: string | null;
    type: string | null;
    type_desc?: string | null;
    title: string | null;
    status?: string | null;
  } | null;
}

export interface WeekDistrictDeputy {
  id: string;
  short_name: string;
  party_acronym: string | null;
  party_color: string | null;
}

export interface WeekInitiativeRow {
  external_id: string;
  title: string | null;
  number: string | null;
  type: string | null;
  type_desc: string | null;
  status: string | null;
  submitted_at: string | null;
  deputy_ids: string[];
}

export interface WeekQuestionRow {
  id: string;
  external_id: string;
  number: string;
  legislature_roman: string;
  session: number | null;
  subject: string;
  sent_at: string | null;
  official_url: string;
  entities: string[];
  deputy_ids: string[];
}

export interface DeputyWeekActivity {
  deputy: WeekDistrictDeputy;
  initiatives: WeekInitiativeRow[];
  questions: WeekQuestionRow[];
}

export interface DistrictWeekActivitySummary {
  deputies: DeputyWeekActivity[];
  totalInitiatives: number;
  totalQuestions: number;
}

function normalizePortuguese(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * True when the initiative's recorded phase is a final overall vote ("Votação final global").
 * `party_votes` has no per-vote phase column, so the rule relies strictly on `initiatives.status`.
 */
export function isFinalOverallVote(vote: Pick<WeekVoteRow, 'initiatives'>): boolean {
  const status = vote.initiatives?.status;
  if (!status) return false;
  return normalizePortuguese(status).includes('final global');
}

/**
 * Neutral selection rule for up to `limit` votes of a week:
 * 1. Final overall votes first ("Votação final global")
 * 2. Newest vote date first (`voted_at` descending)
 * 3. Ties broken by official vote identifier (`external_id` ascending)
 */
export function selectWeekVotes(
  votes: readonly WeekVoteRow[],
  limit = MAX_WEEK_VOTES
): WeekVoteRow[] {
  const seen = new Set<string>();
  const unique: WeekVoteRow[] = [];

  for (const vote of votes) {
    const id = vote.external_id || `${vote.initiative_id}:${vote.voted_at}:${vote.session_number}`;
    if (seen.has(id)) continue;
    seen.add(id);
    unique.push(vote);
  }

  return unique
    .sort((a, b) => {
      const aFinal = isFinalOverallVote(a) ? 0 : 1;
      const bFinal = isFinalOverallVote(b) ? 0 : 1;
      if (aFinal !== bFinal) return aFinal - bFinal;

      const byDate = (b.voted_at || '').localeCompare(a.voted_at || '');
      if (byDate !== 0) return byDate;

      return (a.external_id || '').localeCompare(b.external_id || '');
    })
    .slice(0, limit);
}

/**
 * Group weekly initiatives signed and questions sent by each deputy elected by the district.
 * Everything is strictly alphabetical (pt locale): deputies by short_name, initiatives by title,
 * and questions by subject. Only deputies with recorded items in the week appear in the list.
 */
export function groupDistrictWeekActivity(
  deputies: readonly WeekDistrictDeputy[],
  initiatives: readonly WeekInitiativeRow[],
  questions: readonly WeekQuestionRow[]
): DistrictWeekActivitySummary {
  const byDeputy = new Map<string, DeputyWeekActivity>();

  for (const deputy of deputies) {
    byDeputy.set(deputy.id, { deputy, initiatives: [], questions: [] });
  }

  const countedInitiativeIds = new Set<string>();
  for (const initiative of initiatives) {
    let matched = false;
    for (const deputyId of new Set(initiative.deputy_ids)) {
      const entry = byDeputy.get(deputyId);
      if (entry) {
        entry.initiatives.push(initiative);
        matched = true;
      }
    }
    if (matched) countedInitiativeIds.add(initiative.external_id);
  }

  const countedQuestionIds = new Set<string>();
  for (const question of questions) {
    let matched = false;
    for (const deputyId of new Set(question.deputy_ids)) {
      const entry = byDeputy.get(deputyId);
      if (entry) {
        entry.questions.push(question);
        matched = true;
      }
    }
    if (matched) countedQuestionIds.add(question.external_id);
  }

  const active = [...byDeputy.values()]
    .filter((entry) => entry.initiatives.length > 0 || entry.questions.length > 0)
    .map((entry) => ({
      deputy: entry.deputy,
      initiatives: [...entry.initiatives].sort(
        (a, b) =>
          (a.title ?? '').localeCompare(b.title ?? '', 'pt') ||
          a.external_id.localeCompare(b.external_id)
      ),
      questions: [...entry.questions].sort(
        (a, b) =>
          a.subject.localeCompare(b.subject, 'pt') || a.external_id.localeCompare(b.external_id)
      ),
    }))
    .sort(
      (a, b) =>
        a.deputy.short_name.localeCompare(b.deputy.short_name, 'pt') ||
        a.deputy.id.localeCompare(b.deputy.id)
    );

  return {
    deputies: active,
    totalInitiatives: countedInitiativeIds.size,
    totalQuestions: countedQuestionIds.size,
  };
}

/** Build `/semana` or `/semana/:slug` with optional validated `?semana=YYYY-Www`. */
export function weekPath(districtSlug?: string | null, weekId?: string | null): string {
  const base = districtSlug ? `/semana/${encodeURIComponent(districtSlug)}` : '/semana';
  if (weekId && isValidIsoWeek(weekId)) {
    return `${base}?semana=${encodeURIComponent(weekId)}`;
  }
  return base;
}

/** Format a question reference, e.g. "Pergunta n.º 42/XVII/1". */
export function formatWeekQuestionCode(
  question: Pick<WeekQuestionRow, 'number' | 'legislature_roman' | 'session'>
): string {
  const base = `Pergunta n.º ${question.number}/${question.legislature_roman}`;
  return question.session != null ? `${base}/${question.session}` : base;
}
