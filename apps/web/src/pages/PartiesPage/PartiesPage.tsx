import { Link } from 'react-router-dom';
import { OfficialSource } from '@/components/DataSource';
import { ErrorState, LoadingState } from '@/components/data';
import { FigureCaptions } from '@/components/data/FigureRow';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import { Page, PageHeader, Section } from '@/components/layout';
import { PartyCard } from '@/components/Parties';
import { SEO, SEO_CONFIGS } from '@/components/SEO';
import { SIGNATURES_NOTE } from '@/lib/deputyIndicators';
import { PAGE_INTRO } from '@/lib/share/previews';
import { usePartyStats } from '@/services/parties';

export function PartiesPage() {
  const { data: parties, isLoading, error, refetch } = usePartyStats();
  const totalDeputies = parties?.reduce((sum, p) => sum + p.deputy_count, 0) ?? 0;

  return (
    <>
      <SEO {...SEO_CONFIGS.parties} url="/partidos" />
      <Page
        cover={
          <PageHeader
            title={PAGE_INTRO['/partidos'].title}
            aside={<LegislatureBadge className="font-semibold text-lg" />}
            description={PAGE_INTRO['/partidos'].description}
            actions={
              <Link to="/partidos/comparar" className="btn">
                Comparar partidos
              </Link>
            }
          />
        }
      >
        {isLoading && <LoadingState count={9} />}
        {error && (
          <ErrorState title="Não foi possível carregar os partidos" onRetry={() => refetch()} />
        )}
        {parties && (
          <Section
            title="Partidos"
            aside={
              <span className="type-narrow">
                {parties.length} partidos, {totalDeputies} deputados
              </span>
            }
            note={
              <>
                <span data-testid="list-order">
                  Por número de deputados; em caso de igualdade, por ordem alfabética.
                </span>{' '}
                {SIGNATURES_NOTE} <OfficialSource />
              </>
            }
          >
            <FigureCaptions />
            <ul className="divide-y divide-neutral-6 md:divide-y-0 md:pt-1">
              {parties.map((party) => (
                <li key={party.id}>
                  <PartyCard party={party} />
                </li>
              ))}
            </ul>
          </Section>
        )}
      </Page>
    </>
  );
}

export default PartiesPage;
