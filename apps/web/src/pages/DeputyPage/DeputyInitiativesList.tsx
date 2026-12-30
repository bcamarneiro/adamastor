import { Link } from 'react-router-dom';
import { CURRENT_LEGISLATURE_LABEL } from 'shared';
import { DataSourceBadge } from '@/components/DataSource';
import { FeedLinks } from '@/components/ListPage';
import { Section } from '@/components/layout/Section';
import { INITIATIVES_OPEN_DATA_URL } from '@/services/decrees/decrees';
import { initiativeDetailsPath } from '@/services/diplomas/diplomas';
import { useDeputyInitiatives } from '@/services/reportCard/useDeputyInitiatives';
import { formatDate } from '@/utils/dateUtils';

interface DeputyInitiativesListProps {
  deputyId: string;
  limit?: number;
}

/** The latest initiatives a deputy signs, each linked to its own page. */
export function DeputyInitiativesList({ deputyId, limit = 5 }: DeputyInitiativesListProps) {
  const { data, isLoading, error } = useDeputyInitiatives(deputyId, limit);

  return (
    <Section
      title="Iniciativas mais recentes"
      note={`As últimas ${limit} iniciativas legislativas da ${CURRENT_LEGISLATURE_LABEL} em que é autor ou coautor, da entrada mais recente para a mais antiga.`}
    >
      {isLoading && <p className="text-neutral-10">A carregar iniciativas…</p>}
      {error && <p className="text-danger-11">Não foi possível carregar as iniciativas.</p>}
      {data && data.length === 0 && (
        <p className="text-neutral-10">
          Sem iniciativas registadas para este deputado na {CURRENT_LEGISLATURE_LABEL}.
        </p>
      )}

      {data && data.length > 0 && (
        <>
          <ul data-testid="deputy-initiatives">
            {data.map((initiative) => (
              <li
                key={initiative.external_id}
                className="grid gap-x-6 gap-y-1 border-neutral-5 border-t py-3 first:border-t-0 first:pt-0 sm:grid-cols-[9rem_minmax(0,1fr)]"
              >
                <p className="type-narrow font-bold text-sm">
                  {initiative.submitted_at ? formatDate(initiative.submitted_at) : 'sem data'}
                </p>
                <div className="min-w-0">
                  <p className="break-words font-semibold leading-snug">
                    <Link to={initiativeDetailsPath(initiative.external_id)} className="link">
                      {initiative.title?.trim() || 'Sem título'}
                    </Link>
                  </p>
                  <p className="mt-1 text-neutral-10 text-sm">
                    {initiative.type_desc?.trim() || initiative.type?.trim() || 'Iniciativa'}
                    {initiative.number ? ` n.º ${initiative.number}` : ''} · Última fase registada:{' '}
                    {initiative.status?.trim() || 'sem dados'}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-4 border-neutral-5 border-t pt-3">
            <DataSourceBadge
              label="Fonte: parlamento.pt, dados abertos das iniciativas"
              sourceUrl={INITIATIVES_OPEN_DATA_URL}
            />
            <FeedLinks
              feeds={[
                {
                  href: `/feeds/deputado/${deputyId}/iniciativas`,
                  label: 'Novas iniciativas deste deputado',
                },
              ]}
            />
          </div>
        </>
      )}
    </Section>
  );
}

export default DeputyInitiativesList;
