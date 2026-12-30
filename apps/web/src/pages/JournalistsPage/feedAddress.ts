import {
  getFeedThemeInfo,
  MAX_SEARCH_LENGTH,
  MIN_SEARCH_LENGTH,
  ministrySlug,
} from '@/lib/feeds/routes';
import { isUuid } from '@/lib/share/routes';
import { BASE_URL } from '@/lib/share/site';

export {
  buildFixedFeedUrl,
  CITATION_TEMPLATE,
  FIXED_FEEDS,
  type FixedFeedInfo,
  type FixedFeedKind,
  JOURNALIST_QUESTIONS,
  type JournalistQuestion,
} from '@/lib/editorial/journalists';

/** Matches the ministry slug syntax enforced by `matchFeedRequest`. */
const VALID_MINISTRY_SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,118}[a-z0-9])?$/;

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, '');
}

function hasControlChars(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

/** Builds `/feeds/temas/<id>` only when `<id>` is a published theme accepted by `matchFeedRequest`. */
export function buildThemeFeedUrl(themeId: string, baseUrl = BASE_URL): string | null {
  const cleanId = themeId.trim();
  if (!cleanId || !getFeedThemeInfo(cleanId)) return null;
  return `${normalizeBaseUrl(baseUrl)}/feeds/temas/${cleanId}`;
}

/**
 * Builds `/feeds/perguntas/prazo-ultrapassado/<slug>` using `ministrySlug`, returning `null`
 * if the resulting slug would not be accepted by `matchFeedRequest`.
 */
export function buildMinistryFeedUrl(entityName: string, baseUrl = BASE_URL): string | null {
  const slug = ministrySlug(entityName);
  if (!VALID_MINISTRY_SLUG_RE.test(slug)) return null;
  return `${normalizeBaseUrl(baseUrl)}/feeds/perguntas/prazo-ultrapassado/${slug}`;
}

/** Builds `/feeds/deputado/<uuid>/iniciativas` when given a valid deputy UUID. */
export function buildDeputyFeedUrl(deputyId: string, baseUrl = BASE_URL): string | null {
  const clean = deputyId.trim();
  if (!isUuid(clean)) return null;
  return `${normalizeBaseUrl(baseUrl)}/feeds/deputado/${clean.toLowerCase()}/iniciativas`;
}

export type SearchFeedResult =
  | { status: 'empty' }
  | { status: 'invalid-chars' }
  | { status: 'too-short'; min: number; length: number }
  | { status: 'too-long'; max: number; length: number }
  | { status: 'valid'; normalized: string; url: string };

/**
 * Validates a search term against `MIN_SEARCH_LENGTH`..`MAX_SEARCH_LENGTH` (from `routes.ts`)
 * and builds `/feeds/pesquisa?q=<encoded>` in the browser without touching analytics or URL state.
 */
export function buildSearchFeedUrl(rawQuery: string, baseUrl = BASE_URL): SearchFeedResult {
  if (rawQuery.length === 0) {
    return { status: 'empty' };
  }
  if (hasControlChars(rawQuery)) {
    return { status: 'invalid-chars' };
  }
  const normalized = rawQuery.trim().replace(/\s+/g, ' ');
  if (normalized.length < MIN_SEARCH_LENGTH) {
    return { status: 'too-short', min: MIN_SEARCH_LENGTH, length: normalized.length };
  }
  if (normalized.length > MAX_SEARCH_LENGTH) {
    return { status: 'too-long', max: MAX_SEARCH_LENGTH, length: normalized.length };
  }
  return {
    status: 'valid',
    normalized,
    url: `${normalizeBaseUrl(baseUrl)}/feeds/pesquisa?q=${encodeURIComponent(normalized)}`,
  };
}

/** Deduplicates, filters to valid feed slugs, and sorts ministry names alphabetically in PT-PT. */
export function sortMinistryNames(names: readonly string[]): string[] {
  const unique = new Set<string>();
  for (const name of names) {
    const trimmed = name.trim();
    if (trimmed && buildMinistryFeedUrl(trimmed) !== null) {
      unique.add(trimmed);
    }
  }
  return [...unique].sort((a, b) => a.localeCompare(b, 'pt-PT'));
}
