import { SEO, SEO_CONFIGS } from '@/components/SEO';
import { ContentPage } from '../AboutPage/ContentPage';
import methodologyPtMd from './methodology-pt.md';

const MethodologyPage: React.FC = () => {
  return (
    <>
      <SEO {...SEO_CONFIGS.methodology} url="/metodologia" />
      <ContentPage
        title={SEO_CONFIGS.methodology.title}
        description={SEO_CONFIGS.methodology.description}
        markdown={methodologyPtMd}
      />
    </>
  );
};

export default MethodologyPage;
