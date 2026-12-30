import { Link } from 'react-router-dom';
import { Page, PageHeader } from '@/components/layout';
import { PartyComparison } from '@/components/Parties';
import { SEO } from '@/components/SEO';

export function PartyComparisonPage() {
  return (
    <>
      <SEO
        title="Comparar partidos"
        description="Põe dois partidos lado a lado: deputados, iniciativas, intervenções e presenças em plenário."
        url="/partidos/comparar"
      />
      <Page
        cover={
          <PageHeader
            title="Comparar partidos"
            description="Dois partidos, os mesmos indicadores, lado a lado."
            actions={
              <Link to="/partidos" className="link inline-flex min-h-10 items-center">
                Ver todos os partidos
              </Link>
            }
          />
        }
      >
        <div className="max-w-4xl">
          <PartyComparison />
        </div>
      </Page>
    </>
  );
}

export default PartyComparisonPage;
