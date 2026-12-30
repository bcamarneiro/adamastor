import { SEO, SEO_CONFIGS } from '@/components/SEO';
import { PRIVACIDADE_MD } from '@/lib/editorial/privacidade';
import { ContentPage } from '../AboutPage/ContentPage';

const PrivacidadePage: React.FC = () => {
  return (
    <>
      <SEO {...SEO_CONFIGS.privacidade} url="/privacidade" />
      <ContentPage
        title={SEO_CONFIGS.privacidade.title}
        description={SEO_CONFIGS.privacidade.description}
        markdown={PRIVACIDADE_MD}
      />
    </>
  );
};

export default PrivacidadePage;
