import { SEO } from '@/components/SEO';
import { ContentPage } from '../AboutPage/ContentPage';
import contributePtMd from './contribute-pt.md';

const DESCRIPTION =
  "Como podes ajudar o projeto Debaixo d'Olho. Reportar erros, validar correções, sugerir melhorias ou contribuir com código.";

const ContributePage: React.FC = () => {
  return (
    <>
      <SEO title="Contribuir" description={DESCRIPTION} url="/contribuir" />
      <ContentPage title="Contribuir" description={DESCRIPTION} markdown={contributePtMd} />
    </>
  );
};

export default ContributePage;
