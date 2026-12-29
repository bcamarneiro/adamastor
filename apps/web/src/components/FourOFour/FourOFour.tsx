import { Link } from 'react-router-dom';
import { Page } from '@/components/layout/Page';
import { PageHeader } from '@/components/layout/PageHeader';
import { SEO, SEO_CONFIGS } from '@/components/SEO';

const FourOFour: React.FC = () => (
  <>
    <SEO {...SEO_CONFIGS.notFound} noindex />
    <Page
      cover={
        <PageHeader
          title="Este número não vem na lista"
          description="A página que procuras não existe ou foi movida."
        />
      }
    >
      <div className="flex flex-wrap gap-3">
        <Link to="/" className="btn">
          Ir para o início
        </Link>
        <Link to="/lista" className="btn-outline">
          Ver a lista de deputados
        </Link>
      </div>
    </Page>
  </>
);

export default FourOFour;
