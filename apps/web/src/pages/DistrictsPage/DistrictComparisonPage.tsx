import { Link } from 'react-router-dom';
import { DistrictComparison } from '@/components/Districts';
import { Page, PageHeader } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { PAGE_INTRO, STATIC_PAGES } from '@/lib/share/previews';

export function DistrictComparisonPage() {
  return (
    <>
      <SEO {...STATIC_PAGES['/distritos/comparar']} url="/distritos/comparar" />
      <Page
        cover={
          <PageHeader
            title={PAGE_INTRO['/distritos/comparar'].title}
            description={PAGE_INTRO['/distritos/comparar'].description}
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
