import { CURRENT_LEGISLATURE_LABEL } from 'shared';
import {
  getFeedThemeInfo,
  MAX_SEARCH_LENGTH,
  MIN_SEARCH_LENGTH,
  ministrySlug,
} from '@/lib/feeds/routes';
import { isUuid } from '@/lib/share/routes';
import { BASE_URL } from '@/lib/share/site';

/** Matches the ministry slug syntax enforced by `matchFeedRequest`. */
const VALID_MINISTRY_SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,118}[a-z0-9])?$/;

export interface JournalistQuestion {
  id: string;
  question: string;
  detail: string;
  to: string;
}

/**
 * Concrete questions the site answers today, each pointing to the exact filtered address
 * checked against the corresponding page component. Ordered by kind of parliamentary record;
 * where a theme example is needed, the first theme alphabetically is used.
 */
export const JOURNALIST_QUESTIONS: readonly JournalistQuestion[] = [
  {
    id: 'perguntas-prazo-ultrapassado',
    question: 'Que perguntas escritas ao Governo já ultrapassaram o prazo de 30 dias sem resposta?',
    detail:
      'Lista de perguntas sem resposta depois do prazo de 30 dias (ou prazo prorrogado), com o destinatário, a data de envio e a ligação oficial.',
    to: '/perguntas?estado=prazo-ultrapassado',
  },
  {
    id: 'decretos-vetados',
    question: 'Que decretos aprovados pelo Parlamento foram vetados pelo Presidente da República?',
    detail:
      'Decretos com veto registado na secção «Depois da votação», com as datas de envio, veto, reapreciação e eventual confirmação.',
    to: '/diplomas?decreto=vetados#depois-da-votacao',
  },
  {
    id: 'leis-publicadas',
    question: 'Que leis aprovadas na legislatura já foram publicadas em Diário da República?',
    detail:
      'Diplomas do tipo «Lei» com publicação em Diário da República registada, data de publicação e ligação ao texto oficial.',
    to: '/diplomas?tipo=Lei&estado=publicado',
  },
  {
    id: 'votacoes-aprovadas',
    question: 'Como votou cada grupo parlamentar nas propostas aprovadas em plenário?',
    detail:
      'Votações aprovadas em plenário, da mais recente para a mais antiga, com a posição de cada grupo parlamentar e ligação ao registo oficial.',
    to: '/votacoes?resultado=aprovado',
  },
  {
    id: 'votacoes-por-tema',
    question: 'Que votações houve sobre um tema específico?',
    detail:
      'Exemplo com o primeiro tema por ordem alfabética (Agricultura, florestas e pescas); podes escolher qualquer outro tema em /temas.',
    to: '/temas/agricultura?ver=votacoes',
  },
  {
    id: 'iniciativas-com-votacao',
    question: 'Que iniciativas legislativas já foram a votação em plenário?',
    detail:
      'Projetos e propostas que já têm votação registada, cada um com o percurso da proposta, autores e votações por grupo parlamentar.',
    to: '/initiatives?votacao=com',
  },
  {
    id: 'agenda-plenario',
    question: 'Que reuniões plenárias estão agendadas na Assembleia da República?',
    detail:
      'Próximas sessões plenárias marcadas na agenda oficial, em hora de Lisboa, com os pontos e as iniciativas ligadas.',
    to: '/agenda?tipo=plenario',
  },
];

export type FixedFeedKind = 'votes' | 'laws' | 'vetoes';

export interface FixedFeedInfo {
  kind: FixedFeedKind;
  title: string;
  description: string;
  path: string;
}

export const FIXED_FEEDS: readonly FixedFeedInfo[] = [
  {
    kind: 'votes',
    title: 'Votações em plenário',
    description: `Todas as votações em plenário da ${CURRENT_LEGISLATURE_LABEL}, com o resultado e a posição de cada grupo parlamentar.`,
    path: '/feeds/votacoes',
  },
  {
    kind: 'laws',
    title: 'Novas leis publicadas',
    description: `Leis e leis orgânicas da ${CURRENT_LEGISLATURE_LABEL} publicadas em Diário da República.`,
    path: '/feeds/leis',
  },
  {
    kind: 'vetoes',
    title: 'Vetos presidenciais',
    description: `Decretos da Assembleia da República vetados pelo Presidente da República na ${CURRENT_LEGISLATURE_LABEL}.`,
    path: '/feeds/vetos',
  },
];

export const CITATION_TEMPLATE = `Segundo os dados abertos da Assembleia da República (${CURRENT_LEGISLATURE_LABEL}), consultados no Debaixo d'olho (${BASE_URL}/<página>, dados de <data>).`;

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

/** Builds the canonical Atom feed URL for one of the three fixed feeds. */
export function buildFixedFeedUrl(kind: FixedFeedKind, baseUrl = BASE_URL): string {
  const base = normalizeBaseUrl(baseUrl);
  const path = FIXED_FEEDS.find((feed) => feed.kind === kind)?.path ?? '/feeds/votacoes';
  return `${base}${path}`;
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
