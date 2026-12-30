import { Link } from 'react-router-dom';
import { Section } from '@/components/layout';
import {
  AGENDA_OFFICIAL_URL,
  formatEventTimeLisbon,
  formatLisbonCompactDate,
  formatLisbonDate,
  isAgendaEventPastInLisbon,
  officialAgendaUrl,
  useAgendaFreshness,
  useThisWeekPlenary,
} from '@/services/agenda';
import { formatPortugueseDate } from '@/services/freshness/freshness';

/**
 * Small neutral block on the landing page for the full current Monday–Sunday Lisbon week.
 * - Renders ONLY when `agenda_events` has at least one row for the current legislature.
 * - Shows this week's plenary sessions (marking earlier ones of the week as "Já realizada").
 * - Says "Não há mais reuniões plenárias esta semana" when all plenaries of the week have passed.
 * - Says "Sem reuniões plenárias marcadas esta semana" only when the week truly has none.
 */
export function ThisWeekInParliament({ className }: { className?: string }) {
  const { data, isLoading } = useThisWeekPlenary(5);
  const { status: freshness } = useAgendaFreshness();

  if (isLoading || !data || !data.hasData) {
    return null;
  }

  const { weekItems, nextPlenary, monday, sunday, todayIso, nowTimeLisbon } = data;
  const weekRange = `${formatLisbonCompactDate(monday)} – ${formatLisbonCompactDate(sunday)}`;
  const dataDateLabel = freshness.lastSyncedAt
    ? formatPortugueseDate(freshness.lastSyncedAt)
    : 'sem dados';

  const itemsWithStatus = weekItems.map((item) => ({
    item,
    isPast: isAgendaEventPastInLisbon(item, todayIso, nowTimeLisbon),
  }));
  const allPast = itemsWithStatus.length > 0 && itemsWithStatus.every((entry) => entry.isPast);

  // Keep the landing block compact (up to 3 items): if more than 3 exist, prioritize upcoming ones
  const displayedItems =
    itemsWithStatus.length <= 3
      ? itemsWithStatus
      : (() => {
          const upcoming = itemsWithStatus.filter((entry) => !entry.isPast);
          if (upcoming.length >= 3) return upcoming.slice(0, 3);
          const pastNeeded = 3 - upcoming.length;
          const recentPast = itemsWithStatus.filter((entry) => entry.isPast).slice(-pastNeeded);
          return [...recentPast, ...upcoming];
        })();

  return (
    <Section
      className={className}
      title="Esta semana no Parlamento"
      note={
        <>
          Sessões plenárias desta semana ({weekRange}), por data e hora (hora de Lisboa). Dados
          verificados a {dataDateLabel}. Fonte:{' '}
          <a href={AGENDA_OFFICIAL_URL} target="_blank" rel="noopener noreferrer" className="link">
            agenda.parlamento.pt
          </a>
          .
        </>
      }
      aside={
        <Link to="/agenda" className="link">
          Ver toda a agenda
        </Link>
      }
    >
      {freshness.isSyncStale && freshness.lastSyncedAt && (
        <p
          role="status"
          data-testid="landing-agenda-stale-notice"
          className="mb-4 border-2 border-neutral-12 bg-neutral-3 px-3 py-2 text-sm"
        >
          <strong>Dados da agenda desatualizados.</strong> Última sincronização a{' '}
          {formatPortugueseDate(freshness.lastSyncedAt)} ({freshness.syncAgeDays}{' '}
          {freshness.syncAgeDays === 1 ? 'dia' : 'dias'}).
        </p>
      )}

      {allPast && (
        <div className="mb-3 text-sm">
          <p className="font-semibold">Não há mais reuniões plenárias esta semana.</p>
          {nextPlenary && (
            <p className="mt-1">Próximo plenário: {formatLisbonDate(nextPlenary.event_date)}</p>
          )}
        </div>
      )}

      {displayedItems.length > 0 ? (
        <ul className="@container divide-y divide-neutral-5 border-neutral-12 border-b-2">
          {displayedItems.map(({ item, isPast }) => (
            <li
              key={item.external_id}
              className="grid gap-x-8 gap-y-1 py-4 @2xl:grid-cols-[15rem_minmax(0,1fr)]"
            >
              <div className="type-narrow">
                <p className="font-semibold">{formatLisbonDate(item.event_date)}</p>
                <p className="text-neutral-10 text-sm">{formatEventTimeLisbon(item)}</p>
                {isPast && (
                  <span className="mt-1 inline-block border border-neutral-8 px-2 py-0.5 font-semibold text-neutral-11 text-xs">
                    Já realizada
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="break-words font-bold text-base">
                  {item.title}
                  {item.subtitle ? ` — ${item.subtitle}` : ''}
                </p>
                {item.summary_excerpt && (
                  <p className="mt-1 line-clamp-2 max-w-[65ch] break-words text-neutral-11 text-sm">
                    {item.summary_excerpt}
                  </p>
                )}
                <a
                  href={officialAgendaUrl(item)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link mt-1 inline-flex min-h-10 items-center text-sm"
                >
                  Ver no parlamento.pt
                  <span className="sr-only">
                    : {item.title} ({formatLisbonDate(item.event_date)})
                  </span>
                </a>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="border-neutral-12 border-b-2 py-4 text-sm">
          <p>Sem reuniões plenárias marcadas esta semana.</p>
          {nextPlenary && (
            <p className="mt-1 font-semibold">
              Próximo plenário: {formatLisbonDate(nextPlenary.event_date)}
            </p>
          )}
        </div>
      )}
    </Section>
  );
}
