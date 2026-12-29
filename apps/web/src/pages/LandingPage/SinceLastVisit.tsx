import { X } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { OfficialSource } from '@/components/DataSource';
import { ErrorState, LoadingState } from '@/components/data';
import { Section } from '@/components/layout';
import { VoteOutcome } from '@/components/Votes/VoteOutcome';
import { formatMoment } from '@/lib/formatMoment';
import { formatPortugueseDate } from '@/services/freshness/freshness';
import { useDataFreshness } from '@/services/freshness/useDataFreshness';
import { countTopic, useTopics } from '@/services/topics/topics';
import { useVisitStore } from '@/services/visit/visit';
import { useNewVotes } from '@/services/votes';
import { votePath } from '@/services/votes/votes';

const SHOWN = 3;

const newOnes = (count: number) => (count === 1 ? '1 votação nova' : `${count} votações novas`);

function votesLink(params: Record<string, string | null>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  return `/votacoes?${search}`;
}

/** The words the reader follows. `titles` is null while there is nothing to count. */
function FollowedTopics({ since, titles }: { since: string | null; titles: string[] | null }) {
  const { topics, unfollow } = useTopics();
  const heading = useRef<HTMLHeadingElement>(null);
  if (topics.length === 0) return null;

  return (
    <div className="mt-6">
      <h3 ref={heading} tabIndex={-1} className="mb-1 font-bold text-lg">
        Temas que segues
      </h3>
      <ul className="max-w-xl">
        {topics.map((topic) => {
          const count = titles ? countTopic(titles, topic) : null;
          return (
            <li key={topic} className="flex items-center gap-3 border-neutral-5 border-t">
              <Link
                to={votesLink({ q: topic, desde: count ? since : null })}
                className="flex min-h-11 min-w-0 flex-1 flex-wrap items-center gap-x-3 hover:bg-yellow hover:text-ink"
              >
                <span className="link min-w-0 break-words font-semibold">{topic}</span>
                {count !== null && <span>{count === 0 ? 'nada de novo' : newOnes(count)}</span>}
              </Link>
              <button
                type="button"
                aria-label={`Deixar de seguir «${topic}»`}
                onClick={() => {
                  unfollow(topic);
                  // The button is about to go; the focus stays in the list.
                  heading.current?.focus();
                }}
                className="grid size-11 shrink-0 place-items-center hover:bg-yellow hover:text-ink"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * What reached the site since this browser was last here. A first visit has nothing to
 * compare with, so it shows nothing.
 */
export function SinceLastVisit() {
  const since = useVisitStore((state) => state.since);
  const hasTopics = useTopics((state) => state.topics.length > 0);
  const { data, isLoading, error, refetch } = useNewVotes(since);
  const { freshness } = useDataFreshness();

  if (!since) {
    return hasTopics ? (
      <Section
        className="mb-16 border-t-0 pt-0"
        title="Os teus temas"
        note="Na próxima visita, diz-te quantas votações novas há em cada um."
      >
        <FollowedTopics since={null} titles={null} />
      </Section>
    ) : null;
  }

  // A thousand rows at most come back; with some missing, a count by topic would be wrong.
  const titles =
    data && data.votes.length === data.count
      ? data.votes.map((vote) => vote.initiatives?.title ?? '')
      : null;

  return (
    <Section
      className="mb-16 border-t-0 pt-0 md:mb-24"
      title="Desde a tua última visita"
      note={
        <>
          O que chegou ao site depois de {formatMoment(since)}. Uma votação pode ser publicada dias
          depois de acontecer. <OfficialSource />
        </>
      }
      aside={
        data && data.count > 0 ? (
          <Link to={votesLink({ desde: since })} className="link">
            {data.count === 1 ? 'Ver a votação nova' : `Ver as ${newOnes(data.count)}`}
          </Link>
        ) : undefined
      }
    >
      {isLoading && <LoadingState count={SHOWN} />}
      {error && (
        <ErrorState
          title="Não foi possível ver o que há de novo."
          onRetry={() => {
            refetch();
          }}
        />
      )}
      {data?.count === 0 && (
        <p>
          Nenhuma votação nova.
          {freshness &&
            ` Os dados foram atualizados a ${formatPortugueseDate(freshness.lastSyncedAt)}.`}
        </p>
      )}
      {data && data.count > 0 && (
        <ul>
          {data.votes.slice(0, SHOWN).map((vote) => (
            <li
              key={
                vote.external_id || `${vote.initiative_id}-${vote.voted_at}-${vote.session_number}`
              }
              className="grid gap-x-8 gap-y-3 border-neutral-12 border-t-2 py-4 md:grid-cols-[1fr_20rem]"
            >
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
          ))}
        </ul>
      )}
      <FollowedTopics since={since} titles={titles} />
    </Section>
  );
}
