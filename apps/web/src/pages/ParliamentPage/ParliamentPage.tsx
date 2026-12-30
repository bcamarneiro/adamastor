import { Outlet } from 'react-router-dom';
import { SEO, SEO_CONFIGS } from '@/components/SEO';

const ParliamentPage: React.FC = () => {
  return (
    <>
      <SEO {...SEO_CONFIGS.parliament} url="/parliament" />
      <Outlet />
    </>
  );
};

export default ParliamentPage;
