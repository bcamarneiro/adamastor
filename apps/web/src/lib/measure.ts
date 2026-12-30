import type { CaptureResult, PostHog } from 'posthog-js';
import { pageOnly } from './pageOnly';

/**
 * Audience measurement with PostHog in cookieless mode: nothing is stored in the browser, and
 * the visitor is counted by a hash that PostHog computes on its own servers.
 *
 * Only what is listed here leaves the page. `/privacidade` describes it: change both together.
 */
const ALLOWED = new Set([
  // What PostHog needs to accept and count the event.
  'token',
  'distinct_id',
  '$cookieless_mode',
  '$process_person_profile',
  '$raw_user_agent',
  '$timezone',
  '$host',
  '$lib',
  '$lib_version',
  '$insert_id',
  '$time',
  // Which page, and which site the reader came from.
  '$current_url',
  '$pathname',
  '$referring_domain',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  // The kind of device.
  '$browser',
  '$os',
  '$device_type',
  // The details of our own events.
  'via',
  'kind',
  'site',
]);

/** Our own events, with the only detail each one may carry. */
interface Events {
  /** The reader shared a page. */
  partilhou: { via: 'sistema' | 'copiar' };
  /** The reader copied a citation or the address of a feed. */
  copiou: { kind: 'citação' | 'feed' };
  /** The reader downloaded a table. */
  descarregou: { kind: 'csv' };
  /** The reader followed a link to another site. Only its name is sent. */
  'saiu para': { site: string };
}

export function onlyAllowed(event: CaptureResult | null): CaptureResult | null {
  if (!event) return null;
  const properties = Object.fromEntries(
    Object.entries(event.properties)
      .filter(([key]) => ALLOWED.has(key))
      .map(([key, value]) => [
        key,
        key === '$current_url' || key === '$pathname' ? pageOnly(String(value)) : value,
      ])
  );
  const { $set, $set_once, ...rest } = event;
  return { ...rest, properties: { ...properties, $geoip_disable: true } };
}

/** Browsers can ask sites not to measure them. We listen. */
export function refusesMeasurement(browser: {
  doNotTrack?: string | null;
  globalPrivacyControl?: boolean;
}): boolean {
  return browser.doNotTrack === '1' || browser.globalPrivacyControl === true;
}

let client: Promise<PostHog | null> | undefined;

function load(): Promise<PostHog | null> {
  client ??= start().catch(() => null);
  return client;
}

async function start(): Promise<PostHog | null> {
  const key = import.meta.env.VITE_POSTHOG_KEY;
  if (!key || refusesMeasurement(navigator)) return null;

  // This build has no code to fetch scripts from other addresses.
  const { posthog } = await import('posthog-js/dist/module.slim.no-external');
  posthog.init(key, {
    // vercel.json passes it on to PostHog in the European Union.
    api_host: '/ingest',
    ui_host: 'https://eu.posthog.com',
    cookieless_mode: 'always',
    person_profiles: 'never',
    before_send: onlyAllowed,
    capture_pageview: false,
    capture_pageleave: false,
    autocapture: false,
    capture_heatmaps: false,
    capture_dead_clicks: false,
    capture_exceptions: false,
    capture_performance: false,
    disable_session_recording: true,
    disable_surveys: true,
    disable_external_dependency_loading: true,
    advanced_disable_flags: true,
  });
  return posthog as unknown as PostHog;
}

export function measurePage(): void {
  // Read now: by the time the library arrives the reader may be on another page.
  const { href, pathname } = window.location;
  load().then((posthog) =>
    posthog?.capture('$pageview', { $current_url: href, $pathname: pathname })
  );
}

export function measure<Name extends keyof Events>(name: Name, detail: Events[Name]): void {
  load().then((posthog) => posthog?.capture(name, detail));
}

/** The site a click leads to, when it leaves this one. */
export function siteOf(target: EventTarget | null): string | null {
  const link = target instanceof Element ? target.closest('a') : null;
  if (!link || !/^https?:$/.test(link.protocol) || link.host === window.location.host) return null;
  return link.hostname;
}
