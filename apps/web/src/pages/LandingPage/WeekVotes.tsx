import { Link } from 'react-router-dom';
import { OfficialSource } from '@/components/DataSource';
import { ErrorState, LoadingState } from '@/components/data';
import { Section } from '@/components/layout';
import { VoteTeaser, voteKey } from '@/components/Votes/VoteTeaser';
import { addDaysIso, formatLisbonCompactDate, todayInLisbon } from '@/services/agenda';
import { formatPortugueseDate } from '@/services/freshness/freshness';
import { useDataFreshness } from '@/services/freshness/useDataFreshness';
import { useVotesHeldSince } from '@/services/votes';

const SHOWN = 5;
const DAYS = 7;

/** What the Parliament voted in the last seven days: the result, and each group's side. */
export function WeekVotes({ className }: { className?: string }) {
  const today = todayInLisbon();
  const from = addDaysIso(today, -DAYS);
  const { data, isLoading, error, refetch } = useVotesHeldSince(from, SHOWN);
  const { freshness } = useDataFreshness();

  const shown = data?.votes.length ?? 0;
  const total = data?.count ?? null;

  return (
    <Section
      className={className}
      title={`Votado nos últimos ${DAYS} dias`}
      note={
        <>
          Votações de {formatLisbonCompactDate(from)} a {formatLisbonCompactDate(today)}, da mais
          recente para a mais antiga.
          {total !== null && total > shown && ` Aqui estão as ${shown} mais recentes de ${total}.`}{' '}
          São do Parlamento inteiro: cada voto fica registado por grupo parlamentar, não por
          deputado nem por círculo. <OfficialSource />
        </>
      }
      aside={
        <Link to="/votacoes" className="link">
          Ver todas as votações
        </Link>
      }
    >
      {isLoading && <LoadingState count={3} />}
      {error && (
        <ErrorState
          title="Não foi possível carregar as votações desta semana."
          onRetry={() => {
            refetch();
          }}
        />
      )}
      {data && shown === 0 && (
        <p>
          Sem votações registadas neste período. O Parlamento pode publicar uma votação dias depois
          de ela acontecer.
          {freshness &&
            ` Os dados foram atualizados a ${formatPortugueseDate(freshness.lastSyncedAt)}.`}
        </p>
      )}
      {data && shown > 0 && (
        <ul>
          {data.votes.map((vote) => (
            <VoteTeaser key={voteKey(vote)} vote={vote} />
          ))}
        </ul>
      )}
    </Section>
  );
}
