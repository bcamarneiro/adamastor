import { Link } from 'react-router-dom';
import { usePartyRecentVotes } from '@/services/votes';
import {
  formatList,
  officialUrl,
  POSITION_LABEL,
  positionOf,
  resultLabel,
  votePath,
} from '@/services/votes/votes';
import { Section } from '../layout/Section';

interface PartyVotesListProps {
  partyAcronym: string;
  limit?: number;
}

export function PartyVotesList({ partyAcronym, limit = 5 }: PartyVotesListProps) {
  const { data, isLoading, error } = usePartyRecentVotes(partyAcronym, limit);

  return (
    <Section
      title={`Como votou o ${partyAcronym} nas últimas votações`}
      note="O Parlamento regista o voto por grupo parlamentar; o voto individual de cada deputado só é público em votações nominais."
    >
      {isLoading && <p className="text-neutral-10">A carregar votações…</p>}
      {error && <p className="text-danger-11">Não foi possível carregar as votações.</p>}
      {data && data.length === 0 && (
        <p className="text-neutral-10">Sem votações registadas para este partido.</p>
      )}

      <ul>
        {data?.map((v) => (
          <li
            key={v.external_id || `${v.initiative_id}-${v.voted_at}-${v.session_number}`}
            className="grid gap-x-6 gap-y-1 border-neutral-5 border-t py-3 first:border-t-0 first:pt-0 sm:grid-cols-[6.5rem_minmax(0,1fr)]"
          >
            <p className="font-bold">{POSITION_LABEL[positionOf(v, partyAcronym)]}</p>
            <div className="min-w-0">
              <p className="break-words">
                <Link to={votePath(v.external_id)} className="link">
                  {v.initiatives?.title ?? 'Sem título'}
                </Link>
              </p>
              <p className="mt-1 text-neutral-10 text-sm">
                {new Date(v.voted_at).toLocaleDateString('pt-PT')}
                {v.initiatives?.type ? ` · ${v.initiatives.type}` : ''}
                {v.initiatives?.number ? ` ${v.initiatives.number}` : ''}
              </p>
              <p className="text-neutral-10 text-sm">
                {resultLabel(v)} · A favor: {formatList(v.parties_favor)}
              </p>
              {v.initiatives?.external_id && (
                <a
                  href={officialUrl(v.initiatives.external_id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link inline-block py-1 text-sm"
                >
                  Ver no parlamento.pt
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export default PartyVotesList;
