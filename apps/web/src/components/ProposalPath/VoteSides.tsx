import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { hasPartyRecord, type PartyVote } from '@/services/votes/votes';

type Sides = Pick<PartyVote, 'parties_favor' | 'parties_against' | 'parties_abstain'>;

interface VoteSidesProps {
  vote: Sides;
  /** Acronyms of the parties that have a page. Any other name stays plain text. */
  parties: string[] | undefined;
}

const SIDES: { label: string; key: keyof Sides }[] = [
  { label: 'A favor', key: 'parties_favor' },
  { label: 'Contra', key: 'parties_against' },
  { label: 'Abstenção', key: 'parties_abstain' },
];

export function partyPath(acronym: string): string {
  return `/partidos/${encodeURIComponent(acronym.toLowerCase())}`;
}

/**
 * On which side each parliamentary group was, in the order of the official
 * record. Each party links to its page; the three sides look the same.
 */
export function VoteSides({ vote, parties }: VoteSidesProps) {
  if (!hasPartyRecord(vote)) {
    return <p className="text-sm">Os dados do Parlamento não dizem como votou cada partido.</p>;
  }
  const known = new Set(parties ?? []);

  return (
    <dl className="type-narrow grid grid-cols-[5.5rem_1fr] gap-y-1">
      {SIDES.map(({ label, key }) => {
        const names = vote[key] ?? [];
        return (
          <Fragment key={key}>
            <dt>{label}</dt>
            <dd className="font-semibold">
              {names.length === 0
                ? '—'
                : names.map((name, index) => (
                    <Fragment key={name}>
                      {index > 0 && ', '}
                      {known.has(name) ? (
                        <Link to={partyPath(name)} className="link">
                          {name}
                        </Link>
                      ) : (
                        name
                      )}
                    </Fragment>
                  ))}
            </dd>
          </Fragment>
        );
      })}
    </dl>
  );
}

export default VoteSides;
