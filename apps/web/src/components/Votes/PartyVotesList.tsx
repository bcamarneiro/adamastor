import { usePartyRecentVotes } from '@/services/votes';
import {
  formatList,
  officialUrl,
  POSITION_LABEL,
  positionOf,
  resultLabel,
  type VotePosition,
} from '@/services/votes/votes';

const POSITION_STYLE: Record<VotePosition, string> = {
  favor: 'bg-success-3 text-success-11',
  contra: 'bg-danger-3 text-danger-11',
  abstenção: 'bg-warning-3 text-warning-11',
  'sem registo': 'bg-neutral-3 text-neutral-11',
};

interface PartyVotesListProps {
  partyAcronym: string;
  limit?: number;
}

export function PartyVotesList({ partyAcronym, limit = 5 }: PartyVotesListProps) {
  const { data, isLoading, error } = usePartyRecentVotes(partyAcronym, limit);

  return (
    <section aria-labelledby="party-votes-title" className="space-y-3">
      <h2 id="party-votes-title" className="text-lg font-bold text-neutral-12">
        Como votou o {partyAcronym} nas últimas votações
      </h2>

      {isLoading && <p className="text-sm text-neutral-11">A carregar votações…</p>}
      {error && <p className="text-sm text-danger-11">Não foi possível carregar as votações.</p>}
      {data && data.length === 0 && (
        <p className="text-sm text-neutral-11">Sem votações registadas para este partido.</p>
      )}

      <ul className="space-y-2">
        {data?.map((v) => {
          const pos = positionOf(v, partyAcronym);
          return (
            <li
              key={`${v.initiative_id}-${v.voted_at}-${v.session_number}`}
              className="rounded-lg border border-neutral-6 bg-neutral-1 p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs text-neutral-11">
                  {new Date(v.voted_at).toLocaleDateString('pt-PT')}
                  {v.initiatives?.type ? ` · ${v.initiatives.type}` : ''}
                  {v.initiatives?.number ? ` ${v.initiatives.number}` : ''}
                </span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${POSITION_STYLE[pos]}`}
                >
                  {POSITION_LABEL[pos]}
                </span>
              </div>
              <p className="mt-1 text-sm text-neutral-12">{v.initiatives?.title ?? 'Sem título'}</p>
              <p className="mt-1 text-xs text-neutral-11">
                {resultLabel(v)} · A favor: {formatList(v.parties_favor)}
              </p>
              {v.initiatives?.external_id && (
                <a
                  href={officialUrl(v.initiatives.external_id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-block text-xs text-accent-11 underline"
                >
                  Ver no parlamento.pt
                </a>
              )}
            </li>
          );
        })}
      </ul>

      <p className="text-xs text-neutral-11">
        O Parlamento regista o voto por grupo parlamentar; o voto individual de cada deputado só é
        público em votações nominais.
      </p>
    </section>
  );
}

export default PartyVotesList;
