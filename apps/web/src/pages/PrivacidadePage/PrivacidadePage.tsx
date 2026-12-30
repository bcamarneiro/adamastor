import { SEO, SEO_CONFIGS } from '@/components/SEO';
import { ContentPage } from '../AboutPage/ContentPage';
import privacidadePtMd from './privacidade-pt.md';

const PrivacidadePage: React.FC = () => {
  return (
    <>
      <SEO {...SEO_CONFIGS.privacidade} url="/privacidade" />
      <ContentPage
        title={SEO_CONFIGS.privacidade.title}
        description={SEO_CONFIGS.privacidade.description}
        markdown={privacidadePtMd}
      />
    </>
  );
};

export default PrivacidadePage;
