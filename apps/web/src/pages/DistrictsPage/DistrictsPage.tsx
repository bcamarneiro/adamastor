import { Link } from 'react-router-dom';
import { OfficialSource } from '@/components/DataSource';
import { DistrictCard, PortugalMap } from '@/components/Districts';
import { ErrorState, LoadingState } from '@/components/data';
import { FigureCaptions } from '@/components/data/FigureRow';
import { LegislatureBadge } from '@/components/LegislatureBadge';
import { Page, PageHeader, Section } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { SIGNATURES_NOTE } from '@/lib/deputyIndicators';
import { useDistrictStats } from '@/services/districts';

export function DistrictsPage() {
  const { data: districts, isLoading, error, refetch } = useDistrictStats();
  const totalDeputies = districts?.reduce((sum, d) => sum + d.active_deputies, 0) ?? 0;

  return (
    <>
      <SEO
        title="Círculos eleitorais"
        description="Os círculos eleitorais portugueses: quantos deputados tem cada um, as assinaturas em iniciativas e as presenças em plenário."
        url="/distritos"
      />
      <Page
        cover={
          <PageHeader
            title="Círculos eleitorais"
            aside={<LegislatureBadge className="font-semibold text-lg" />}
            description="Deputados, assinaturas em iniciativas e presenças de cada círculo eleitoral"
            actions={
              <Link to="/distritos/comparar" className="btn">
                Comparar círculos
              </Link>
            }
          />
        }
      >
        {isLoading && <LoadingState count={16} />}
        {error && (
          <ErrorState title="Não foi possível carregar os círculos" onRetry={() => refetch()} />
        )}
        {districts && (
          <div className="grid gap-12 lg:grid-cols-[7fr_4fr]">
            <Section
              title="Todos os círculos"
              aside={
                <span className="type-narrow">
                  {districts.length} círculos, {totalDeputies} deputados
                </span>
              }
              note={
                <>
                  <span data-testid="list-order">Por ordem alfabética.</span> {SIGNATURES_NOTE}{' '}
                  <OfficialSource />
                </>
              }
            >
              <FigureCaptions />
              <ul className="divide-y divide-neutral-6 md:divide-y-0 md:pt-1">
                {districts.map((district) => (
                  <li key={district.id}>
                    <DistrictCard district={district} />
                  </li>
                ))}
              </ul>
            </Section>

            <Section
              title="Mapa de Portugal"
              note="A cor mostra o número de deputados de cada círculo. Escolhe um para veres os seus deputados."
              className="max-lg:order-first lg:sticky lg:top-[calc(var(--header-height)+1.5rem)] lg:self-start"
            >
              <PortugalMap districts={districts} className="max-w-sm" />
            </Section>
          </div>
        )}
      </Page>
    </>
  );
}

export default DistrictsPage;
