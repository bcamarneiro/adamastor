import { Link } from 'react-router-dom';
import { DistrictComparison } from '@/components/Districts';
import { Page, PageHeader } from '@/components/layout';
import { SEO } from '@/components/SEO';

export function DistrictComparisonPage() {
  return (
    <>
      <SEO
        title="Comparar círculos"
        description="Põe dois círculos eleitorais lado a lado: deputados, iniciativas e presenças em plenário."
        url="/distritos/comparar"
      />
      <Page
        cover={
          <PageHeader
            title="Comparar círculos"
            description="Dois círculos eleitorais, os mesmos indicadores, lado a lado."
            actions={
              <Link to="/distritos" className="link inline-flex min-h-10 items-center">
                Ver todos os círculos
              </Link>
            }
          />
        }
      >
        <div className="max-w-4xl">
          <DistrictComparison />
        </div>
      </Page>
    </>
  );
}

export default DistrictComparisonPage;
