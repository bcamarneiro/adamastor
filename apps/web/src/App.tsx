import { lazy, Suspense } from 'react';

const PrivacidadePage = lazy(() => import('./pages/PrivacidadePage/PrivacidadePage'));

import { useAppSettingsStore } from '@store/useAppSettingsStore';
import { cn } from '@utils/cn';
import { Navigate, Route, Routes } from 'react-router-dom';

import { DataFreshnessBanner } from './components/DataFreshnessBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import FourOFour from './components/FourOFour/FourOFour';
import LoadingScreen from './components/LoadingScreen/LoadingScreen';
import { OnboardingModal } from './components/Onboarding';

// Core pages - loaded eagerly
import LandingPage from './pages/LandingPage/LandingPage';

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
const ContributePage = lazy(() =>
  import('./pages/ContributePage').then((m) => ({ default: m.ContributePage }))
);
const VotesPage = lazy(() => import('./pages/VotesPage/VotesPage'));
const MissionPage = lazy(() =>
  import('./pages/MissionPage').then((m) => ({ default: m.MissionPage }))
);

function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-accent-9" />
    </div>
  );
}

const App = () => {
  const { theme } = useAppSettingsStore();

  return (
    <ErrorBoundary>
      <div
        className={cn(
          'flex flex-col h-[100vh] w-[100vw] bg-neutral-1 text-neutral-12 font-serif',
          theme === 'dark' && 'dark'
        )}
      >
        <OnboardingModal />
        <LoadingScreen />
        <DataFreshnessBanner />
        <Suspense fallback={<PageLoader />}>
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
            <Route path="contribuir" element={<ContributePage />} />
            <Route path="missao" element={<MissionPage />} />

            {/* Report Card Feature */}
            <Route path="report-card" element={<HomePage />} />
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

            <Route path="privacidade" element={<PrivacidadePage />} />

            <Route path="*" element={<FourOFour />} />
          </Routes>
        </Suspense>
      </div>
    </ErrorBoundary>
  );
};

export default App;
