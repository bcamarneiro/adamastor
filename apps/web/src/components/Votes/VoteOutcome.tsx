import { formatList, hasPartyRecord, type PartyVote, resultLabel } from '@/services/votes/votes';

export type VoteOutcomeData = Pick<
  PartyVote,
  'result' | 'is_unanimous' | 'parties_favor' | 'parties_against' | 'parties_abstain'
>;

/** The result of a vote and on which side each parliamentary group was. */
export function VoteOutcome({ vote }: { vote: VoteOutcomeData }) {
  return (
    <div>
      <p className="mb-1 font-bold">{resultLabel(vote)}</p>
      {hasPartyRecord(vote) ? (
        <dl className="type-narrow grid grid-cols-[5.5rem_1fr] gap-y-1">
          <dt>A favor</dt>
          <dd className="font-semibold">{formatList(vote.parties_favor)}</dd>
          <dt>Contra</dt>
          <dd className="font-semibold">{formatList(vote.parties_against)}</dd>
          <dt>Abstenção</dt>
          <dd className="font-semibold">{formatList(vote.parties_abstain)}</dd>
        </dl>
      ) : (
        <p className="text-sm">Os dados do Parlamento não dizem como votou cada partido.</p>
      )}
    </div>
  );
}
