import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PartyVote } from '@/services/votes/votes';
import { memoryStorage } from '@/test/memoryStorage';
import * as comoVotavas from './comoVotavas';
import {
  answeredProposals,
  answerProposal,
  COMO_VOTAVAS_STORAGE_KEY,
  clearAnswers,
  createInitialState,
  eraseSavedAnswers,
  goToNextProposal,
  isProposalRevealed,
  loadSavedAnswers,
  PROPOSAL_LIMIT,
  remainingCount,
  resumeVoting,
  saveAnswers,
  selectProposals,
  skippedCount,
  stopAndSummarize,
  voteKey,
} from './comoVotavas';

function makeVote(overrides: Partial<PartyVote> & { id?: string } = {}): PartyVote {
  const id = overrides.id ?? 'init-1';
  return {
    external_id: overrides.external_id ?? `V-${id}`,
    initiative_id: overrides.initiative_id ?? id,
    session_number: overrides.session_number ?? 1,
    voted_at: overrides.voted_at ?? '2026-06-10',
    result: overrides.result ?? 'approved',
    is_unanimous: overrides.is_unanimous ?? false,
    parties_favor: overrides.parties_favor ?? ['PSD', 'CDS-PP'],
    parties_against: overrides.parties_against ?? ['PS', 'BE'],
    parties_abstain: overrides.parties_abstain ?? ['IL'],
    initiatives:
      overrides.initiatives !== undefined
        ? overrides.initiatives
        : {
            external_id: `EXT-${id}`,
            number: `10/XVII/1`,
            type: 'Projeto de Lei',
            title: `Proposta ${id}`,
          },
  };
}

describe('selectProposals', () => {
  it('orders newest first, excludes unanimous and incomplete votes, and caps at 10', () => {
    const votes: PartyVote[] = [
      makeVote({ id: 'unanimous', voted_at: '2026-06-25', is_unanimous: true }),
      makeVote({
        id: 'no-parties',
        voted_at: '2026-06-24',
        parties_favor: [],
        parties_against: [],
        parties_abstain: [],
      }),
      makeVote({
        id: 'no-title',
        voted_at: '2026-06-23',
        initiatives: { external_id: 'EXT-NT', number: '1', type: 'Projeto de Lei', title: '   ' },
      }),
      ...Array.from({ length: 12 }, (_, idx) => {
        const day = String(idx + 1).padStart(2, '0');
        return makeVote({
          id: `v-${day}`,
          voted_at: `2026-06-${day}`,
          initiatives: {
            external_id: `EXT-${day}`,
            number: `${idx + 1}/XVII/1`,
            type: 'Projeto de Lei',
            title: `Alteração ao n.º 3 do art. 42.º do DL ${day}`,
          },
        });
      }),
    ];

    const selected = selectProposals(votes);

    expect(selected).toHaveLength(PROPOSAL_LIMIT);
    expect(selected.map((v) => v.initiative_id)).toEqual([
      'v-12',
      'v-11',
      'v-10',
      'v-09',
      'v-08',
      'v-07',
      'v-06',
      'v-05',
      'v-04',
      'v-03',
    ]);
    // Keeps unclear official titles untouched.
    expect(selected[0].initiatives?.title).toBe('Alteração ao n.º 3 do art. 42.º do DL 12');
  });

  it('breaks date ties by initiative_id ascending and deduplicates identical votes', () => {
    const duplicate = makeVote({ id: 'b', voted_at: '2026-06-15', session_number: 2 });
    const selected = selectProposals([
      duplicate,
      makeVote({ id: 'a', voted_at: '2026-06-15', session_number: 2 }),
      duplicate,
    ]);

    expect(selected.map((v) => v.initiative_id)).toEqual(['a', 'b']);
  });
});

describe('ComoVotavas state logic', () => {
  const proposals = [
    makeVote({ id: 'p1', voted_at: '2026-06-12' }),
    makeVote({ id: 'p2', voted_at: '2026-06-11' }),
    makeVote({ id: 'p3', voted_at: '2026-06-10' }),
  ];

  it('reveals nothing before answering and hides results again on the next proposal', () => {
    const initial = createInitialState(proposals, {});
    expect(initial.revealedKey).toBeNull();
    expect(proposals.every((p) => !isProposalRevealed(initial, p))).toBe(true);

    const afterVote = answerProposal(initial, proposals, 'favor');
    expect(isProposalRevealed(afterVote, proposals[0])).toBe(true);
    expect(isProposalRevealed(afterVote, proposals[1])).toBe(false);
    expect(isProposalRevealed(afterVote, proposals[2])).toBe(false);

    const onSecond = goToNextProposal(afterVote, proposals);
    expect(onSecond.currentIndex).toBe(1);
    expect(onSecond.revealedKey).toBeNull();
    expect(proposals.every((p) => !isProposalRevealed(onSecond, p))).toBe(true);
  });

  it('skips without revealing and omits skipped proposals from answeredProposals', () => {
    let state = createInitialState(proposals, {});
    state = answerProposal(state, proposals, 'favor');
    state = goToNextProposal(state, proposals);

    // Skip proposal 2: immediately moves to proposal 3 without revealing proposal 2.
    state = answerProposal(state, proposals, 'saltar');
    expect(state.currentIndex).toBe(2);
    expect(state.revealedKey).toBeNull();
    expect(proposals.every((p) => !isProposalRevealed(state, p))).toBe(true);
    expect(skippedCount(proposals, state.answers)).toBe(1);

    // Finish on proposal 3.
    state = answerProposal(state, proposals, 'contra');
    state = goToNextProposal(state, proposals);
    expect(state.finished).toBe(true);

    const summary = answeredProposals(proposals, state.answers);
    expect(summary.map((item) => [item.vote.initiative_id, item.answer])).toEqual([
      ['p1', 'favor'],
      ['p3', 'contra'],
    ]);
  });

  it('supports stopping early, resuming unanswered proposals, and clearing all answers', () => {
    let state = createInitialState(proposals, {});
    state = answerProposal(state, proposals, 'abstenção');
    state = stopAndSummarize(state);

    expect(state.finished).toBe(true);
    expect(state.revealedKey).toBeNull();
    expect(remainingCount(proposals, state.answers)).toBe(2);
    expect(answeredProposals(proposals, state.answers)).toHaveLength(1);

    state = resumeVoting(state, proposals);
    expect(state.finished).toBe(false);
    expect(state.currentIndex).toBe(1);
    expect(isProposalRevealed(state, proposals[1])).toBe(false);

    state = clearAnswers();
    expect(state).toEqual({ answers: {}, currentIndex: 0, revealedKey: null, finished: false });
  });

  it('never computes any affinity score, percentage, closest party, or per-party tally', () => {
    const state = answerProposal(createInitialState(proposals, {}), proposals, 'favor');
    const summary = answeredProposals(proposals, state.answers);

    expect(summary).toHaveLength(1);
    expect(Object.keys(summary[0]).sort()).toEqual(['answer', 'vote']);

    const exportNames = Object.keys(comoVotavas).join(' ');
    expect(exportNames).not.toMatch(/score|affin|percent|match|rank|closest|tally|partyCount/i);
  });
});

describe('browser-only storage', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
  });

  it('persists valid choices, drops invalid data, and erases cleanly', () => {
    const vote = makeVote({ id: 'p1', voted_at: '2026-06-12' });
    const key = voteKey(vote);

    saveAnswers({ [key]: 'contra' });
    expect(loadSavedAnswers()).toEqual({ [key]: 'contra' });

    localStorage.setItem(
      COMO_VOTAVAS_STORAGE_KEY,
      JSON.stringify({ version: 1, answers: { [key]: 'favor', bad: 'inventado' } })
    );
    expect(loadSavedAnswers()).toEqual({ [key]: 'favor' });

    eraseSavedAnswers();
    expect(localStorage.getItem(COMO_VOTAVAS_STORAGE_KEY)).toBeNull();
    expect(loadSavedAnswers()).toEqual({});
  });

  it('recovers cleanly from malformed JSON in localStorage', () => {
    localStorage.setItem(COMO_VOTAVAS_STORAGE_KEY, '{not-json');
    expect(loadSavedAnswers()).toEqual({});
  });
});
