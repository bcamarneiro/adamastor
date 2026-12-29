import { Link } from 'react-router-dom';
import { Section } from '@/components/layout';
import {
  AGENDA_OFFICIAL_URL,
  formatEventTimeLisbon,
  formatLisbonCompactDate,
  formatLisbonDate,
  officialAgendaUrl,
  useAgendaFreshness,
  useThisWeekPlenary,
} from '@/services/agenda';
import { formatPortugueseDate } from '@/services/freshness/freshness';

/**
 * Small neutral block on the landing page for the current Monday–Sunday Lisbon week.
 * - Shows up to 3 upcoming plenary sessions in the current week.
 * - When the current week has no plenary (e.g. parliamentary recess) but agenda data exists,
 *   shows an empty state plus one line "Próximo plenário: <date>" when one is scheduled.
 * - Hidden completely when the agenda table is missing or completely empty (no data).
 */
export function ThisWeekInParliament() {
  const { data, isLoading } = useThisWeekPlenary(3);
  const { status: freshness } = useAgendaFreshness();

  if (isLoading || !data || data.missingTable) {
    return null;
  }

  const { weekItems, nextPlenary, monday, sunday } = data;
  const hasAnyAgendaData =
    weekItems.length > 0 || nextPlenary !== null || freshness.lastSyncedAt !== null;

  if (!hasAnyAgendaData) {
    return null;
  }

  const weekRange = `${formatLisbonCompactDate(monday)} – ${formatLisbonCompactDate(sunday)}`;
  const dataDateLabel = freshness.lastSyncedAt
    ? formatPortugueseDate(freshness.lastSyncedAt)
    : 'sem dados';

  return (
    <Section
      className="mt-16 md:mt-24"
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

      {weekItems.length > 0 ? (
        <ul className="divide-y divide-neutral-5 border-neutral-12 border-b-2">
          {weekItems.map((item) => (
            <li
              key={item.external_id}
              className="grid gap-x-8 gap-y-1 py-4 md:grid-cols-[15rem_minmax(0,1fr)]"
            >
              <div className="type-narrow">
                <p className="font-semibold">{formatLisbonDate(item.event_date)}</p>
                <p className="text-neutral-10 text-sm">{formatEventTimeLisbon(item)}</p>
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
          <p>Não há sessões plenárias agendadas para esta semana ({weekRange}).</p>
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
