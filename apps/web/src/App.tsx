import { lazy } from 'react';

const PrivacidadePage = lazy(() => import('./pages/PrivacidadePage/PrivacidadePage'));

import { Navigate, Route, Routes } from 'react-router-dom';

import { RouteFocus } from './components/a11y/RouteFocus';
import { SkipLink } from './components/a11y/SkipLink';
import { ErrorBoundary } from './components/ErrorBoundary';
import FourOFour from './components/FourOFour/FourOFour';
import LoadingScreen from './components/LoadingScreen/LoadingScreen';
import { Page } from './components/layout/Page';
import { Measurement } from './components/Measurement';
import { ScrollToTop } from './components/ScrollToTop';
import { ServerPage, type ServerPageSnapshot } from './components/ServerPage/ServerPage';
// Core pages - loaded eagerly
import LandingPage from './pages/LandingPage/LandingPage';
import { useTrackVisit } from './services/visit/visit';
import { useApplyTheme } from './store/useAppSettingsStore';

// Lazy-loaded pages for code splitting
const AboutPage = lazy(() => import('./pages/AboutPage/AboutPage'));
const InitiativeDetails = lazy(
  () => import('./pages/InitiativesPage/InitiativeDetails/InitiativeDetails')
);
const InitiativeList = lazy(() => import('./pages/InitiativesPage/InitiativeList/InitiativeList'));
const InitiativesPage = lazy(() => import('./pages/InitiativesPage/InitiativesPage'));
const ParliamentList = lazy(() => import('./pages/ParliamentPage/ParliamentList/ParliamentList'));
const ParliamentPage = lazy(() => import('./pages/ParliamentPage/ParliamentPage'));
const HomePage = lazy(() => import('./pages/HomePage/HomePage'));
const DistrictPage = lazy(() => import('./pages/DistrictPage/DistrictPage'));
const DeputyPage = lazy(() => import('./pages/DeputyPage/DeputyPage'));
const DeputyListPage = lazy(() =>
  import('./pages/DeputyListPage').then((m) => ({ default: m.DeputyListPage }))
);
const PartiesPage = lazy(() =>
  import('./pages/PartiesPage').then((m) => ({ default: m.PartiesPage }))
);
const PartyComparisonPage = lazy(() =>
  import('./pages/PartiesPage').then((m) => ({ default: m.PartyComparisonPage }))
);
const PartyPage = lazy(() => import('./pages/PartiesPage').then((m) => ({ default: m.PartyPage })));
const DistrictsPage = lazy(() =>
  import('./pages/DistrictsPage').then((m) => ({ default: m.DistrictsPage }))
);
const DistrictComparisonPage = lazy(() =>
  import('./pages/DistrictsPage').then((m) => ({ default: m.DistrictComparisonPage }))
);
const MethodologyPage = lazy(() =>
  import('./pages/MethodologyPage').then((m) => ({ default: m.MethodologyPage }))
);
const DataStatusPage = lazy(() => import('./pages/DataStatusPage/DataStatusPage'));
const JournalistsPage = lazy(() => import('./pages/JournalistsPage/JournalistsPage'));
const ContributePage = lazy(() =>
  import('./pages/ContributePage').then((m) => ({ default: m.ContributePage }))
);
const VotesPage = lazy(() => import('./pages/VotesPage/VotesPage'));
const VoteDetailPage = lazy(() => import('./pages/VotesPage/VoteDetailPage'));
const ComoVotavasPage = lazy(() => import('./pages/ComoVotavasPage/ComoVotavasPage'));
const AgendaPage = lazy(() => import('./pages/AgendaPage/AgendaPage'));
const QuestionsPage = lazy(() => import('./pages/QuestionsPage/QuestionsPage'));
const PetitionsPage = lazy(() => import('./pages/PetitionsPage/PetitionsPage'));
const PetitionDetailPage = lazy(() => import('./pages/PetitionsPage/PetitionDetailPage'));
const DiplomasPage = lazy(() => import('./pages/DiplomasPage/DiplomasPage'));
const DiplomaDetailPage = lazy(() => import('./pages/DiplomasPage/DiplomaDetailPage'));
const ThemesPage = lazy(() => import('./pages/ThemesPage/ThemesPage'));
const ThemeDetailPage = lazy(() => import('./pages/ThemesPage/ThemeDetailPage'));
const WeekPage = lazy(() => import('./pages/WeekPage/WeekPage'));
const MissionPage = lazy(() =>
  import('./pages/MissionPage').then((m) => ({ default: m.MissionPage }))
);

/** Keeps the navigation, the cover and the footer in place while a route's code arrives. */
function PageLoader() {
  return <Page cover={<div className="min-h-44 bg-yellow" />} />;
}

const App = ({ serverPage = null }: { serverPage?: ServerPageSnapshot | null }) => {
  useApplyTheme();
  useTrackVisit();

  return (
    <ErrorBoundary>
      <div className="min-h-dvh bg-neutral-1 text-neutral-12">
        <SkipLink />
        <ScrollToTop />
        <Measurement />
        <RouteFocus />
        <LoadingScreen />
        <ServerPage snapshot={serverPage} fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />

            <Route path="initiatives" element={<InitiativesPage />}>
              <Route index element={<InitiativeList />} />
              <Route path=":selectedInitiativeId/details" element={<InitiativeDetails />} />
            </Route>

            <Route path="parliament" element={<ParliamentPage />}>
              <Route index element={<ParliamentList />} />
            </Route>

            <Route path="about" element={<AboutPage />} />
            <Route path="metodologia" element={<MethodologyPage />} />
            <Route path="dados" element={<DataStatusPage />} />
            <Route path="jornalistas" element={<JournalistsPage />} />
            <Route path="contribuir" element={<ContributePage />} />
            <Route path="missao" element={<MissionPage />} />

            {/* Report Card Feature */}
            <Route path="report-card" element={<HomePage />} />
            <Route path="semana" element={<WeekPage />} />
            <Route path="semana/:districtSlug" element={<WeekPage />} />
            <Route path="distrito/:districtSlug" element={<DistrictPage />} />
            <Route path="deputado/:deputyId" element={<DeputyPage />} />

            {/* Every active deputy, alphabetical. The old ranking URLs land here. */}
            <Route path="lista" element={<DeputyListPage />} />
            <Route path="ranking" element={<Navigate to="/lista" replace />} />
            <Route path="ranking/completo" element={<Navigate to="/lista" replace />} />

            {/* Removed features: old URLs redirect home */}
            <Route path="desperdicio" element={<Navigate to="/" replace />} />
            <Route path="batalha" element={<Navigate to="/" replace />} />

            {/* Parties Feature */}
            <Route path="partidos" element={<PartiesPage />} />
            <Route path="partidos/comparar" element={<PartyComparisonPage />} />
            <Route path="partidos/:partySlug" element={<PartyPage />} />

            {/* Districts Feature */}
            <Route path="distritos" element={<DistrictsPage />} />
            <Route path="distritos/comparar" element={<DistrictComparisonPage />} />

            <Route path="votacoes" element={<VotesPage />} />
            <Route path="votacoes/:voteId" element={<VoteDetailPage />} />
            <Route path="como-votavas" element={<ComoVotavasPage />} />
            <Route path="agenda" element={<AgendaPage />} />
            <Route path="perguntas" element={<QuestionsPage />} />

            <Route path="peticoes" element={<PetitionsPage />} />
            <Route path="peticoes/:petitionId" element={<PetitionDetailPage />} />

            <Route path="diplomas" element={<DiplomasPage />} />
            <Route path="diplomas/:diplomaId" element={<DiplomaDetailPage />} />
            <Route path="temas" element={<ThemesPage />} />
            <Route path="temas/:tema" element={<ThemeDetailPage />} />

            <Route path="privacidade" element={<PrivacidadePage />} />

            <Route path="*" element={<FourOFour />} />
          </Routes>
        </ServerPage>
      </div>
    </ErrorBoundary>
  );
};

export default App;
