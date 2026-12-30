import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import { BrowserRouter } from 'react-router';
import '@styles/index.css';
// import AuthProvider from '@services/auth/AuthProvider.tsx';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import App from '@/App.tsx';
import { pageOnly } from '@/lib/pageOnly';
import { initSentry } from '@/lib/sentry';

/** Vercel learns which page was opened, not the search nor the circle in its address. */
const onlyThePage = <T extends { url: string }>(event: T): T => ({
  ...event,
  url: pageOnly(event.url),
});

// Initialize Sentry before rendering
initSentry();

const root = document.getElementById('root');

if (root) {
  const queryClient = new QueryClient();

  createRoot(root).render(
    <StrictMode>
      <HelmetProvider>
        <QueryClientProvider client={queryClient}>
          {/* <AuthProvider> */}
          <BrowserRouter>
            <App />
          </BrowserRouter>
          {/* </AuthProvider> */}
        </QueryClientProvider>
        <Analytics beforeSend={onlyThePage} />
        <SpeedInsights beforeSend={onlyThePage} />
      </HelmetProvider>
    </StrictMode>
  );
}
