import { SEO, SEO_CONFIGS } from '@/components/SEO';
import { ABOUT_MD } from '@/lib/editorial/about';
import { PAGE_INTRO } from '@/lib/share/previews';
import { ContentPage } from './ContentPage';

const AboutPage: React.FC = () => {
  return (
    <>
      <SEO {...SEO_CONFIGS.about} url="/about" />
      <ContentPage
        title={PAGE_INTRO['/about'].title}
        description={PAGE_INTRO['/about'].description}
        markdown={ABOUT_MD}
      />
    </>
  );
};

export default AboutPage;
