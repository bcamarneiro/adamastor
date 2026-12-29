import * as Sentry from '@sentry/react';
import { scrub } from './withoutQuery';

export function initSentry() {
  // Only initialize in production or staging
  if (import.meta.env.PROD && import.meta.env.VITE_SENTRY_DSN) {
    Sentry.init({
      dsn: import.meta.env.VITE_SENTRY_DSN,
      environment: import.meta.env.VITE_ENVIRONMENT || 'production',

      // Performance monitoring
      tracesSampleRate: 0.1, // 10% of transactions

      // No session replay: a recording carries the address and the links of the page, and with
      // them what the reader searched for and the topics they follow.
      integrations: [Sentry.browserTracingIntegration()],
    });
    // Runs on every report, errors and performance alike.
    Sentry.addEventProcessor(({ sdkProcessingMetadata, ...event }) => ({
      ...scrub(event),
      sdkProcessingMetadata,
    }));
  }
}

// Re-export Sentry for use in error boundaries
export { Sentry };
