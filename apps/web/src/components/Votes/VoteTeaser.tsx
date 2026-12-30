import { Link } from 'react-router-dom';
import { type PartyVote, votePath } from '@/services/votes/votes';
import { VoteOutcome } from './VoteOutcome';

/** One vote in a short list: what was voted, when, and the result with each group's side. */
export function VoteTeaser({ vote }: { vote: PartyVote }) {
  return (
    <li className="grid gap-x-8 gap-y-3 border-neutral-12 border-t-2 py-4 md:grid-cols-[1fr_20rem]">
      <div>
        <h3 className="max-w-[60ch] text-lg leading-snug">
          <Link to={votePath(vote.external_id)} className="link">
            {vote.initiatives?.title ?? 'Sem título'}
          </Link>
        </h3>
        <p className="mt-1 text-sm">
          Votada a {new Date(vote.voted_at).toLocaleDateString('pt-PT')}
        </p>
      </div>
      <VoteOutcome vote={vote} />
    </li>
  );
}

/** Stable across syncs; the fallback covers the few votes published without an identifier. */
export function voteKey(vote: PartyVote): string {
  return vote.external_id || `${vote.initiative_id}-${vote.voted_at}-${vote.session_number}`;
}
