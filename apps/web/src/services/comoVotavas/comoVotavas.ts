import { hasPartyRecord, type PartyVote } from '@/services/votes/votes';

export type ReaderVote = 'favor' | 'contra' | 'abstenção';
export type ReaderChoice = ReaderVote | 'saltar';
export type AnswerRecord = Record<string, ReaderChoice>;

export const PROPOSAL_LIMIT = 10;
export const COMO_VOTAVAS_STORAGE_KEY = 'dolho:como-votavas';

export const READER_VOTE_LABEL: Record<ReaderVote, string> = {
  favor: 'A favor',
  contra: 'Contra',
  abstenção: 'Abstenção',
};

export const READER_CHOICE_LABEL: Record<ReaderChoice, string> = {
  ...READER_VOTE_LABEL,
  saltar: 'Saltada',
};

const VALID_CHOICES = new Set<ReaderChoice>(['favor', 'contra', 'abstenção', 'saltar']);

export function isReaderVote(choice: ReaderChoice | undefined): choice is ReaderVote {
  return choice === 'favor' || choice === 'contra' || choice === 'abstenção';
}

export function voteKey(
  vote: Pick<PartyVote, 'initiative_id' | 'voted_at' | 'session_number'>
): string {
  return `${vote.initiative_id}:${vote.voted_at}:${vote.session_number ?? ''}`;
}

/**
 * Neutral selection rule: up to `limit` most recent votes, newest first
 * (tie-broken by initiative_id, matching the votes list), excluding unanimous
 * votes and any vote without a title or without a recorded party breakdown.
 * Titles are never rewritten.
 */
export function selectProposals(votes: PartyVote[], limit = PROPOSAL_LIMIT): PartyVote[] {
  const seen = new Set<string>();
  const eligible = votes
    .filter((vote) => {
      if (vote.is_unanimous) return false;
      if (!hasPartyRecord(vote)) return false;
      if (!vote.initiatives?.title?.trim()) return false;
      return true;
    })
    .sort((a, b) => {
      const byDate = b.voted_at.localeCompare(a.voted_at);
      if (byDate !== 0) return byDate;
      const byInitiative = a.initiative_id.localeCompare(b.initiative_id);
      if (byInitiative !== 0) return byInitiative;
      return (a.session_number ?? 0) - (b.session_number ?? 0);
    });

  const selected: PartyVote[] = [];
  for (const vote of eligible) {
    const key = voteKey(vote);
    if (seen.has(key)) continue;
    seen.add(key);
    selected.push(vote);
    if (selected.length >= limit) break;
  }
  return selected;
}

export interface ComoVotavasState {
  answers: AnswerRecord;
  currentIndex: number;
  /** Non-null only immediately after answering a proposal, never before. */
  revealedKey: string | null;
  finished: boolean;
}

function firstUnansweredIndex(proposals: PartyVote[], answers: AnswerRecord, from = 0): number {
  for (let i = from; i < proposals.length; i++) {
    if (!(voteKey(proposals[i]) in answers)) return i;
  }
  return -1;
}

export function createInitialState(
  proposals: PartyVote[],
  savedAnswers: AnswerRecord
): ComoVotavasState {
  if (proposals.length === 0) {
    return { answers: { ...savedAnswers }, currentIndex: 0, revealedKey: null, finished: false };
  }
  const next = firstUnansweredIndex(proposals, savedAnswers, 0);
  if (next === -1) {
    return {
      answers: { ...savedAnswers },
      currentIndex: proposals.length - 1,
      revealedKey: null,
      finished: true,
    };
  }
  return {
    answers: { ...savedAnswers },
    currentIndex: next,
    revealedKey: null,
    finished: false,
  };
}

export function answerProposal(
  state: ComoVotavasState,
  proposals: PartyVote[],
  choice: ReaderChoice
): ComoVotavasState {
  const current = proposals[state.currentIndex];
  if (!current || state.finished) return state;

  const key = voteKey(current);
  const answers: AnswerRecord = { ...state.answers, [key]: choice };

  if (choice === 'saltar') {
    const next =
      firstUnansweredIndex(proposals, answers, state.currentIndex + 1) !== -1
        ? firstUnansweredIndex(proposals, answers, state.currentIndex + 1)
        : firstUnansweredIndex(proposals, answers, 0);
    if (next === -1) {
      return { answers, currentIndex: state.currentIndex, revealedKey: null, finished: true };
    }
    return { answers, currentIndex: next, revealedKey: null, finished: false };
  }

  return {
    answers,
    currentIndex: state.currentIndex,
    revealedKey: key,
    finished: false,
  };
}

export function goToNextProposal(
  state: ComoVotavasState,
  proposals: PartyVote[]
): ComoVotavasState {
  const after = firstUnansweredIndex(proposals, state.answers, state.currentIndex + 1);
  const next = after !== -1 ? after : firstUnansweredIndex(proposals, state.answers, 0);
  if (next === -1) {
    return { ...state, revealedKey: null, finished: true };
  }
  return { ...state, currentIndex: next, revealedKey: null, finished: false };
}

export function stopAndSummarize(state: ComoVotavasState): ComoVotavasState {
  return { ...state, revealedKey: null, finished: true };
}

export function resumeVoting(state: ComoVotavasState, proposals: PartyVote[]): ComoVotavasState {
  const next = firstUnansweredIndex(proposals, state.answers, 0);
  if (next === -1) return { ...state, revealedKey: null, finished: true };
  return { ...state, currentIndex: next, revealedKey: null, finished: false };
}

export function clearAnswers(): ComoVotavasState {
  return { answers: {}, currentIndex: 0, revealedKey: null, finished: false };
}

/** True only when the reader has already answered this exact proposal with a vote. */
export function isProposalRevealed(state: ComoVotavasState, vote: PartyVote | undefined): boolean {
  if (!vote || state.finished) return false;
  const key = voteKey(vote);
  return state.revealedKey === key && isReaderVote(state.answers[key]);
}

export interface AnsweredProposal {
  vote: PartyVote;
  answer: ReaderVote;
}

/** Plain list of answered proposals in the same date order. Never computes any party tally or score. */
export function answeredProposals(
  proposals: PartyVote[],
  answers: AnswerRecord
): AnsweredProposal[] {
  const list: AnsweredProposal[] = [];
  for (const vote of proposals) {
    const choice = answers[voteKey(vote)];
    if (isReaderVote(choice)) {
      list.push({ vote, answer: choice });
    }
  }
  return list;
}

export function skippedCount(proposals: PartyVote[], answers: AnswerRecord): number {
  return proposals.filter((vote) => answers[voteKey(vote)] === 'saltar').length;
}

export function remainingCount(proposals: PartyVote[], answers: AnswerRecord): number {
  return proposals.filter((vote) => !(voteKey(vote) in answers)).length;
}

export function hasAnySavedChoice(proposals: PartyVote[], answers: AnswerRecord): boolean {
  return proposals.some((vote) => voteKey(vote) in answers) || Object.keys(answers).length > 0;
}

interface StoredPayload {
  version: 1;
  answers: AnswerRecord;
}

/** Reads saved answers from this browser only. Falls back silently if storage is unavailable. */
export function loadSavedAnswers(): AnswerRecord {
  try {
    const raw = localStorage.getItem(COMO_VOTAVAS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const payload = parsed as Partial<StoredPayload>;
    if (!payload.answers || typeof payload.answers !== 'object') return {};

    const clean: AnswerRecord = {};
    for (const [key, value] of Object.entries(payload.answers)) {
      if (typeof value === 'string' && VALID_CHOICES.has(value as ReaderChoice)) {
        clean[key] = value as ReaderChoice;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveAnswers(answers: AnswerRecord): void {
  try {
    const payload: StoredPayload = { version: 1, answers };
    localStorage.setItem(COMO_VOTAVAS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Storage unavailable (private window or quota): keep answers in memory only.
  }
}

export function eraseSavedAnswers(): void {
  try {
    localStorage.removeItem(COMO_VOTAVAS_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}
