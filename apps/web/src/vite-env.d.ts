/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SAMPLE_ENV_VAR: string;
  /** Public token of the PostHog project. Without it nothing is measured. */
  readonly VITE_POSTHOG_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*.md';

declare const __APP_VERSION__: string;
