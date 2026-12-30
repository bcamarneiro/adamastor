import { SEO, SEO_CONFIGS } from '@/components/SEO';
import { MISSION_MD } from '@/lib/editorial/mission';
import { ContentPage } from '../AboutPage/ContentPage';

const MissionPage: React.FC = () => {
  return (
    <>
      <SEO {...SEO_CONFIGS.mission} url="/missao" />
      <ContentPage
        title={SEO_CONFIGS.mission.title}
        description={SEO_CONFIGS.mission.description}
        markdown={MISSION_MD}
      />
    </>
  );
};

export default MissionPage;
