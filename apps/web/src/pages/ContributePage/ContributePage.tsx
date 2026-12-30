import { SEO } from '@/components/SEO';
import { STATIC_PAGES } from '@/lib/share/previews';
import { ContentPage } from '../AboutPage/ContentPage';
import contributePtMd from './contribute-pt.md';

const DESCRIPTION = STATIC_PAGES['/contribuir'].description;

const ContributePage: React.FC = () => {
  return (
    <>
      <SEO title="Contribuir" description={DESCRIPTION} url="/contribuir" />
      <ContentPage title="Contribuir" description={DESCRIPTION} markdown={contributePtMd} />
    </>
  );
};

export default ContributePage;
