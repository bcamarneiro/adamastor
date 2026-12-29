import { Link } from 'react-router-dom';
import { OfficialSource } from '@/components/DataSource';
import { Section } from '@/components/layout';
import {
  formatEventTimeLisbon,
  formatLisbonDate,
  officialAgendaUrl,
  useUpcomingPlenaryItems,
} from '@/services/agenda';

/**
 * Small neutral block on the landing page with the next three plenary sessions.
 * Hidden completely when there is no agenda data available.
 */
export function ThisWeekInParliament() {
  const { data: items, isLoading } = useUpcomingPlenaryItems(3);

  if (isLoading || !items || items.length === 0) {
    return null;
  }

  return (
    <Section
      className="mt-16 md:mt-24"
      title="Esta semana no Parlamento"
      note={
        <>
          Próximas sessões plenárias, por data e hora (hora de Lisboa). <OfficialSource />
        </>
      }
      aside={
        <Link to="/agenda" className="link">
          Ver toda a agenda
        </Link>
      }
    >
      <ul className="divide-y divide-neutral-5 border-neutral-12 border-b-2">
        {items.map((item) => (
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
              {item.summary && (
                <p className="mt-1 line-clamp-2 max-w-[65ch] break-words text-neutral-11 text-sm">
                  {item.summary}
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
    </Section>
  );
}
