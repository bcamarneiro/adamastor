import { Link } from 'react-router-dom';
import { Page, PageHeader } from '@/components/layout';
import { PartyComparison } from '@/components/Parties';
import { SEO } from '@/components/SEO';
import { PAGE_INTRO, STATIC_PAGES } from '@/lib/share/previews';

export function PartyComparisonPage() {
  return (
    <>
      <SEO {...STATIC_PAGES['/partidos/comparar']} url="/partidos/comparar" />
      <Page
        cover={
          <PageHeader
            title={PAGE_INTRO['/partidos/comparar'].title}
            description={PAGE_INTRO['/partidos/comparar'].description}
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
