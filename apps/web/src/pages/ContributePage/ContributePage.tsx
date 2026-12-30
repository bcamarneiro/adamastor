import { SEO } from '@/components/SEO';
import { CONTRIBUTE_MD } from '@/lib/editorial/contribute';
import { STATIC_PAGES } from '@/lib/share/previews';
import { ContentPage } from '../AboutPage/ContentPage';

const DESCRIPTION = STATIC_PAGES['/contribuir'].description;

const ContributePage: React.FC = () => {
  return (
    <>
      <SEO title="Contribuir" description={DESCRIPTION} url="/contribuir" />
      <ContentPage title="Contribuir" description={DESCRIPTION} markdown={CONTRIBUTE_MD} />
    </>
  );
};

export default ContributePage;
