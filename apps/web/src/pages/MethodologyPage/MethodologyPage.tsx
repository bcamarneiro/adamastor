import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { SEO, SEO_CONFIGS } from '@/components/SEO';
import { assembleMethodologyMarkdown } from '@/lib/editorial/methodology';
import { themesMethodologyMarkdown } from '@/services/themes/themes';
import { ContentPage } from '../AboutPage/ContentPage';

/** The theme tables come from the classifier itself, so the page cannot drift from the rule. */
const markdown = assembleMethodologyMarkdown(themesMethodologyMarkdown());

const MethodologyPage: React.FC = () => {
  const { hash } = useLocation();

  // «Como classificamos» links to /metodologia#temas; the router does not scroll to it by itself.
  useEffect(() => {
    if (!hash) return;
    const timer = setTimeout(() => {
      document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
    }, 0);
    return () => clearTimeout(timer);
  }, [hash]);

  return (
    <>
      <SEO {...SEO_CONFIGS.methodology} url="/metodologia" />
      <ContentPage
        title={SEO_CONFIGS.methodology.title}
        description={SEO_CONFIGS.methodology.description}
        markdown={markdown}
      />
    </>
  );
};

export default MethodologyPage;
