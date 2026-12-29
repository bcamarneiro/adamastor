import { Outlet } from 'react-router-dom';
import { SEO, SEO_CONFIGS } from '@/components/SEO';

const InitiativesPage: React.FC = () => {
  return (
    <>
      <SEO {...SEO_CONFIGS.initiatives} url="/initiatives" />
      <Outlet />
    </>
  );
};

export default InitiativesPage;
