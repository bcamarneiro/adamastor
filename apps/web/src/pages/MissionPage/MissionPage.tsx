import { SEO, SEO_CONFIGS } from '@/components/SEO';
import { ContentPage } from '../AboutPage/ContentPage';
import missionPtMd from './mission-pt.md';

const MissionPage: React.FC = () => {
  return (
    <>
      <SEO {...SEO_CONFIGS.mission} url="/missao" />
      <ContentPage
        title={SEO_CONFIGS.mission.title}
        description={SEO_CONFIGS.mission.description}
        markdown={missionPtMd}
      />
    </>
  );
};

export default MissionPage;
