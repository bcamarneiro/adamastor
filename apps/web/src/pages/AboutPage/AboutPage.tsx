import { SEO, SEO_CONFIGS } from '@/components/SEO';
import aboutPtMd from './about-pt.md';
import { ContentPage } from './ContentPage';

const AboutPage: React.FC = () => {
  return (
    <>
      <SEO {...SEO_CONFIGS.about} url="/about" />
      <ContentPage
        title="Sobre o Debaixo d'olho"
        description={SEO_CONFIGS.about.description}
        markdown={aboutPtMd}
      />
    </>
  );
};

export default AboutPage;
