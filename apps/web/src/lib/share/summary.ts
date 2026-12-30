import { escapeHtml } from './html.js';
import type { LoadedPage } from './load.js';
import {
  type CardFact,
  diplomaPublicationLine,
  diplomaRef,
  formatIsoDay,
  NO_DATA,
  petitionCode,
  STATIC_PAGES,
  type StaticPagePath,
  THEME_TEXT,
} from './previews.js';
import { BASE_URL, DEFAULT_DESCRIPTION, SITE_NAME, SOURCE_NAME } from './site.js';

const PARLIAMENT_OPEN_DATA_URL = 'https://www.parlamento.pt/Cidadania/Paginas/DadosAbertos.aspx';
const PARLIAMENT_BIOGRAPHY_URL = 'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx';
const PARLIAMENT_DIPLOMAS_URL =
  'https://www.parlamento.pt/Cidadania/Paginas/DADiplomasAprovados.aspx';
const PARLIAMENT_PETITIONS_URL = 'https://www.parlamento.pt/Cidadania/Paginas/DAPeticoes.aspx';
const PARLIAMENT_AGENDA_URL = 'https://agenda.parlamento.pt/';
const LICENSE_URL = 'https://github.com/bcamarneiro/debaixo-dolho/blob/main/LICENSE';

const DEFAULT_LEGISLATURE_LABEL = 'XVII Legislatura';
const VOTE_SCOPE_NOTE =
  'Os votos são registados por grupo parlamentar; o voto individual de cada deputado só é público em votações nominais.';

export interface SummaryLink {
  href: string;
  label: string;
}

export interface SummarySource {
  label: string;
  url: string;
  scope: string;
  dataDate: string | null;
}

export interface PageSummary {
  section?: string;
  heading: string;
  lead?: string;
  facts: CardFact[];
  note?: string;
  source: SummarySource;
  related: SummaryLink[];
}

export interface JsonLdBlock {
  data: Record<string, unknown>;
  /** True when the client-side SEO component replaces this exact schema on mount. */
  managedByHelmet?: boolean;
}

/** Allows only http(s) URLs and site-relative paths (never protocol-relative or javascript:). */
export function safeHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^https?:\/\/[^\s<>"]+$/i.test(trimmed)) return trimmed;
  if (/^\/(?!\/)[^\s<>"]*$/.test(trimmed)) return trimmed;
  return null;
}

function safeExternalHttps(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return /^https:\/\/[^\s<>"]+$/i.test(trimmed) ? trimmed : null;
}

function isoDay(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return `${match[1]}-${match[2]}-${match[3]}`;
}

function legislatureLabel(legislature: number | null | undefined): string {
  if (legislature === 17 || !legislature) return DEFAULT_LEGISLATURE_LABEL;
  if (legislature === 16) return 'XVI Legislatura';
  if (legislature === 15) return 'XV Legislatura';
  return `${legislature}.ª Legislatura`;
}

function officialInitiativeUrl(externalId: string): string {
  return `https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=${encodeURIComponent(externalId)}`;
}

function officialPetitionUrl(externalId: string): string {
  return `https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalhePeticao.aspx?BID=${encodeURIComponent(externalId)}`;
}

function formatPlenaryAttendance(facts: {
  attendance_rate?: number | null;
  meetings_attended?: number | null;
  meetings_total?: number | null;
}): string {
  if (
    typeof facts.meetings_total === 'number' &&
    facts.meetings_total > 0 &&
    typeof facts.meetings_attended === 'number'
  ) {
    const base = `${facts.meetings_attended} em ${facts.meetings_total} reuniões plenárias`;
    if (typeof facts.attendance_rate === 'number') {
      return `${base} (${facts.attendance_rate.toFixed(1).replace('.', ',')} %)`;
    }
    return base;
  }
  return NO_DATA;
}

const STATIC_SOURCES: Partial<Record<StaticPagePath, { label: string; url: string }>> = {
  '/diplomas': { label: `${SOURCE_NAME} — Diplomas aprovados`, url: PARLIAMENT_DIPLOMAS_URL },
  '/peticoes': { label: `${SOURCE_NAME} — Petições`, url: PARLIAMENT_PETITIONS_URL },
  '/agenda': { label: `${SOURCE_NAME} — Agenda parlamentar`, url: PARLIAMENT_AGENDA_URL },
};

const HOME_LINKS: SummaryLink[] = [
  { href: '/lista', label: 'Deputados' },
  { href: '/partidos', label: 'Partidos' },
  { href: '/distritos', label: 'Círculos eleitorais' },
  { href: '/votacoes', label: 'Votações' },
  { href: '/initiatives', label: 'Iniciativas' },
  { href: '/diplomas', label: 'Do voto à lei' },
  { href: '/peticoes', label: 'Petições' },
  { href: '/perguntas', label: 'Perguntas ao Governo' },
  { href: '/agenda', label: 'Agenda' },
  { href: '/temas', label: 'Temas' },
  { href: '/dados', label: 'Estado dos dados' },
  { href: '/metodologia', label: 'Metodologia' },
];

const STATIC_RELATED: Partial<Record<StaticPagePath, SummaryLink[]>> = {
  '/lista': [
    { href: '/partidos', label: 'Partidos' },
    { href: '/distritos', label: 'Círculos eleitorais' },
    { href: '/votacoes', label: 'Votações' },
    { href: '/metodologia', label: 'Metodologia' },
  ],
  '/partidos': [
    { href: '/partidos/comparar', label: 'Comparar partidos' },
    { href: '/votacoes', label: 'Votações' },
    { href: '/lista', label: 'Todos os deputados' },
  ],
  '/partidos/comparar': [
    { href: '/partidos', label: 'Partidos' },
    { href: '/distritos/comparar', label: 'Comparar círculos' },
    { href: '/lista', label: 'Todos os deputados' },
  ],
  '/distritos': [
    { href: '/semana', label: 'A tua semana' },
    { href: '/distritos/comparar', label: 'Comparar círculos' },
    { href: '/report-card', label: 'Procurar por código postal' },
    { href: '/lista', label: 'Todos os deputados' },
  ],
  '/semana': [
    { href: '/distritos', label: 'Todos os círculos' },
    { href: '/votacoes', label: 'Votações' },
    { href: '/perguntas', label: 'Perguntas ao Governo' },
    { href: '/agenda', label: 'Agenda' },
  ],
  '/distritos/comparar': [
    { href: '/distritos', label: 'Círculos eleitorais' },
    { href: '/partidos/comparar', label: 'Comparar partidos' },
    { href: '/lista', label: 'Todos os deputados' },
  ],
  '/votacoes': [
    { href: '/como-votavas', label: 'E tu, como votavas?' },
    { href: '/initiatives', label: 'Iniciativas' },
    { href: '/diplomas', label: 'Do voto à lei' },
    { href: '/partidos', label: 'Partidos' },
  ],
  '/diplomas': [
    { href: '/votacoes', label: 'Votações' },
    { href: '/initiatives', label: 'Iniciativas' },
    { href: '/dados', label: 'Estado dos dados' },
  ],
  '/peticoes': [
    { href: '/initiatives', label: 'Iniciativas' },
    { href: '/votacoes', label: 'Votações' },
    { href: '/dados', label: 'Estado dos dados' },
  ],
  '/temas': [
    { href: '/votacoes', label: 'Votações' },
    { href: '/initiatives', label: 'Iniciativas' },
    { href: '/diplomas', label: 'Do voto à lei' },
    { href: '/peticoes', label: 'Petições' },
  ],
  '/dados': [
    { href: '/metodologia', label: 'Metodologia' },
    { href: '/lista', label: 'Deputados' },
    { href: '/votacoes', label: 'Votações' },
    { href: '/diplomas', label: 'Do voto à lei' },
  ],
};

const DEFAULT_RELATED: SummaryLink[] = [
  { href: '/', label: 'Início' },
  { href: '/lista', label: 'Deputados' },
  { href: '/votacoes', label: 'Votações' },
  { href: '/initiatives', label: 'Iniciativas' },
  { href: '/dados', label: 'Estado dos dados' },
];

/** Builds the plain factual summary that goes inside `<div id="root">` before React mounts. */
export function buildSummary(loaded: LoadedPage): PageSummary {
  switch (loaded.kind) {
    case 'home':
      return {
        heading: "O Parlamento debaixo d'olho",
        lead: DEFAULT_DESCRIPTION,
        facts: [],
        note: 'O site mostra atividade registada pela Assembleia da República, sem notas nem classificações.',
        source: {
          label: `${SOURCE_NAME} — Dados Abertos`,
          url: PARLIAMENT_OPEN_DATA_URL,
          scope: DEFAULT_LEGISLATURE_LABEL,
          dataDate: loaded.dataDate,
        },
        related: HOME_LINKS,
      };

    case 'static': {
      const page = STATIC_PAGES[loaded.path];
      const sourceInfo = STATIC_SOURCES[loaded.path] ?? {
        label: `${SOURCE_NAME} — Dados Abertos`,
        url: PARLIAMENT_OPEN_DATA_URL,
      };
      const baseRelated = STATIC_RELATED[loaded.path] ?? DEFAULT_RELATED;
      const related = baseRelated.some((link) => link.href === '/')
        ? baseRelated
        : [{ href: '/', label: 'Início' }, ...baseRelated];
      return {
        heading: page.title,
        lead: page.description,
        facts: [],
        source: {
          label: sourceInfo.label,
          url: sourceInfo.url,
          scope: DEFAULT_LEGISLATURE_LABEL,
          dataDate: loaded.dataDate,
        },
        related,
      };
    }

    case 'theme': {
      const theme = THEME_TEXT[loaded.id];
      return {
        section: 'Temas',
        heading: theme.name,
        lead: theme.description,
        facts: [],
        note: 'Iniciativas, votações por grupo parlamentar, diplomas aprovados, petições e perguntas ao Governo sobre este assunto.',
        source: {
          label: `${SOURCE_NAME} — Dados Abertos`,
          url: PARLIAMENT_OPEN_DATA_URL,
          scope: DEFAULT_LEGISLATURE_LABEL,
          dataDate: loaded.dataDate,
        },
        related: [
          { href: '/temas', label: 'Todos os temas' },
          { href: '/votacoes', label: 'Votações' },
          { href: '/initiatives', label: 'Iniciativas' },
          { href: '/diplomas', label: 'Do voto à lei' },
          { href: '/peticoes', label: 'Petições' },
        ],
      };
    }

    case 'vote': {
      const initExtId = loaded.facts.initiatives?.external_id?.trim() || null;
      const sourceUrl = initExtId ? officialInitiativeUrl(initExtId) : PARLIAMENT_OPEN_DATA_URL;
      const sourceLabel = initExtId
        ? `${SOURCE_NAME} — registo oficial da iniciativa`
        : `${SOURCE_NAME} — Dados Abertos`;
      const related: SummaryLink[] = [
        ...(initExtId
          ? [
              {
                href: `/initiatives/${encodeURIComponent(initExtId)}/details`,
                label: 'Ver iniciativa completa',
              },
            ]
          : []),
        { href: '/votacoes', label: 'Todas as votações' },
        { href: '/partidos', label: 'Partidos' },
        { href: '/initiatives', label: 'Iniciativas' },
      ];
      return {
        section: loaded.preview.card.section,
        heading: loaded.preview.title,
        facts: loaded.preview.card.facts,
        note: VOTE_SCOPE_NOTE,
        source: {
          label: sourceLabel,
          url: sourceUrl,
          scope: DEFAULT_LEGISLATURE_LABEL,
          dataDate: loaded.dataDate,
        },
        related,
      };
    }

    case 'initiative': {
      const sourceUrl =
        safeHref(loaded.facts.source_url) ?? officialInitiativeUrl(loaded.facts.external_id);
      return {
        section: loaded.preview.card.section,
        heading: loaded.preview.title,
        facts: loaded.preview.card.facts,
        source: {
          label: `${SOURCE_NAME} — registo oficial da iniciativa`,
          url: sourceUrl,
          scope: legislatureLabel(loaded.facts.legislature),
          dataDate: loaded.dataDate,
        },
        related: [
          { href: '/initiatives', label: 'Todas as iniciativas' },
          { href: '/votacoes', label: 'Votações' },
          { href: '/diplomas', label: 'Do voto à lei' },
        ],
      };
    }

    case 'deputy': {
      const { facts } = loaded;
      const sourceUrl = safeHref(facts.deputy_source_url) ?? PARLIAMENT_BIOGRAPHY_URL;
      const party = facts.party_acronym?.trim() || null;
      const district = facts.district_name?.trim() || null;
      const districtSlug = facts.district_slug?.trim() || null;
      const summaryFacts: CardFact[] = [
        { label: 'Partido', value: party ?? NO_DATA },
        { label: 'Círculo eleitoral', value: district ?? NO_DATA },
        { label: 'Presenças em plenário', value: formatPlenaryAttendance(facts) },
        ...(typeof facts.proposal_count === 'number'
          ? [{ label: 'Assinaturas em iniciativas', value: String(facts.proposal_count) }]
          : []),
      ];
      const related: SummaryLink[] = [
        ...(party
          ? [
              {
                href: `/partidos/${encodeURIComponent(party.toLowerCase())}`,
                label: `Partido ${party}`,
              },
            ]
          : []),
        ...(district && districtSlug
          ? [
              {
                href: `/distrito/${encodeURIComponent(districtSlug)}`,
                label: `Deputados de ${district}`,
              },
            ]
          : []),
        { href: '/lista', label: 'Todos os deputados' },
        { href: '/initiatives', label: 'Iniciativas' },
        { href: '/perguntas', label: 'Perguntas ao Governo' },
      ];
      return {
        section: 'Deputados',
        heading: loaded.preview.title,
        facts: summaryFacts,
        note: 'Presenças contam apenas reuniões plenárias. Os votos são registados por grupo parlamentar, nunca por deputado individual.',
        source: {
          label: `${SOURCE_NAME} — biografia oficial`,
          url: sourceUrl,
          scope: legislatureLabel(facts.legislature),
          dataDate: loaded.dataDate,
        },
        related,
      };
    }

    case 'party': {
      const { facts } = loaded;
      return {
        section: 'Partidos',
        heading: loaded.preview.card.title,
        lead: loaded.preview.description,
        facts: [
          {
            label: 'Deputados em funções',
            value: typeof facts.deputy_count === 'number' ? String(facts.deputy_count) : NO_DATA,
          },
        ],
        source: {
          label: `${SOURCE_NAME} — Dados Abertos`,
          url: PARLIAMENT_OPEN_DATA_URL,
          scope: DEFAULT_LEGISLATURE_LABEL,
          dataDate: loaded.dataDate,
        },
        related: [
          { href: '/partidos', label: 'Todos os partidos' },
          { href: '/partidos/comparar', label: 'Comparar partidos' },
          { href: '/votacoes', label: 'Votações' },
          { href: '/lista', label: 'Todos os deputados' },
        ],
      };
    }

    case 'district': {
      const { facts } = loaded;
      return {
        section: 'Círculo eleitoral',
        heading: facts.name.trim() || NO_DATA,
        lead: loaded.preview.description,
        facts: [
          {
            label: 'Deputados eleitos',
            value: typeof facts.deputy_count === 'number' ? String(facts.deputy_count) : NO_DATA,
          },
        ],
        source: {
          label: `${SOURCE_NAME} — Dados Abertos`,
          url: PARLIAMENT_OPEN_DATA_URL,
          scope: DEFAULT_LEGISLATURE_LABEL,
          dataDate: loaded.dataDate,
        },
        related: [
          { href: '/distritos', label: 'Todos os círculos' },
          { href: '/distritos/comparar', label: 'Comparar círculos' },
          { href: '/lista', label: 'Todos os deputados' },
        ],
      };
    }

    case 'week': {
      const { facts } = loaded;
      const slug = facts.slug.trim();
      const name = facts.name.trim() || NO_DATA;
      return {
        section: loaded.preview.card.section,
        heading: loaded.preview.title,
        lead: loaded.preview.description,
        facts: loaded.preview.card.facts,
        note: VOTE_SCOPE_NOTE,
        source: {
          label: `${SOURCE_NAME} — Dados Abertos`,
          url: PARLIAMENT_OPEN_DATA_URL,
          scope: DEFAULT_LEGISLATURE_LABEL,
          dataDate: loaded.dataDate,
        },
        related: [
          { href: `/distrito/${encodeURIComponent(slug)}`, label: `Deputados de ${name}` },
          { href: '/votacoes', label: 'Votações' },
          { href: '/perguntas', label: 'Perguntas ao Governo' },
          { href: '/agenda', label: 'Agenda' },
          { href: '/semana', label: 'A tua semana' },
        ],
      };
    }

    case 'diploma': {
      const { facts } = loaded;
      const ref = diplomaRef(facts);
      const sourceUrl =
        safeHref(facts.text_url) ?? safeHref(facts.dr_url) ?? PARLIAMENT_DIPLOMAS_URL;
      const sourceLabel = safeHref(facts.text_url)
        ? `${SOURCE_NAME} — texto oficial`
        : safeHref(facts.dr_url)
          ? 'Diário da República'
          : `${SOURCE_NAME} — Diplomas aprovados`;
      return {
        section: `Do voto à lei · ${ref}`,
        heading: loaded.preview.title,
        facts: [
          { label: 'Referência', value: ref },
          { label: 'Estado', value: diplomaPublicationLine(facts) },
          { label: 'Publicação em DAR', value: formatIsoDay(facts.dar_published_at) },
        ],
        source: {
          label: sourceLabel,
          url: sourceUrl,
          scope: legislatureLabel(facts.legislature),
          dataDate: loaded.dataDate,
        },
        related: [
          { href: '/diplomas', label: 'Todos os diplomas' },
          { href: '/votacoes', label: 'Votações' },
          { href: '/initiatives', label: 'Iniciativas' },
        ],
      };
    }

    case 'petition': {
      const { facts } = loaded;
      const code = petitionCode(facts);
      return {
        section: code,
        heading: loaded.preview.card.title,
        facts: [{ label: 'Número', value: code }, ...loaded.preview.card.facts],
        source: {
          label: `${SOURCE_NAME} — registo oficial da petição`,
          url: officialPetitionUrl(facts.external_id),
          scope: `${facts.legislature_roman} Legislatura`,
          dataDate: loaded.dataDate,
        },
        related: [
          { href: '/peticoes', label: 'Todas as petições' },
          { href: '/initiatives', label: 'Iniciativas' },
          { href: '/votacoes', label: 'Votações' },
        ],
      };
    }
  }
}

/** Plain, compact semantic HTML placed inside `<div id="root">`; React replaces it on boot. */
export function renderSummaryHtml(summary: PageSummary): string {
  const eyebrow = summary.section ? `${SITE_NAME} · ${summary.section}` : SITE_NAME;
  const sourceHref = safeHref(summary.source.url) ?? PARLIAMENT_OPEN_DATA_URL;
  const dataDateText = summary.source.dataDate
    ? ` Dados verificados a ${formatIsoDay(summary.source.dataDate)}.`
    : ` Data dos dados: ${NO_DATA}.`;

  const factsHtml =
    summary.facts.length > 0
      ? `<dl class="max-w-2xl divide-y divide-neutral-5">${summary.facts
          .map(
            (fact) =>
              `<div class="py-2"><dt class="text-sm text-neutral-10">${escapeHtml(fact.label)}</dt><dd class="font-semibold">${escapeHtml(fact.value)}</dd></div>`
          )
          .join('')}</dl>`
      : '';

  const leadHtml = summary.lead
    ? `<p class="mt-3 max-w-[65ch]">${escapeHtml(summary.lead)}</p>`
    : '';

  const noteHtml = summary.note
    ? `<p class="max-w-[65ch] text-sm text-neutral-10">${escapeHtml(summary.note)}</p>`
    : '';

  const relatedLinks = summary.related
    .map((link) => {
      const href = safeHref(link.href);
      if (!href) return '';
      return `<li><a class="underline" href="${escapeHtml(href)}">${escapeHtml(link.label)}</a></li>`;
    })
    .filter(Boolean)
    .join('');

  const relatedHtml = relatedLinks
    ? `<nav aria-label="Ver também"><ul class="flex flex-wrap gap-x-5 gap-y-2 text-sm">${relatedLinks}</ul></nav>`
    : '';

  return [
    '<main class="min-h-dvh bg-neutral-1 text-neutral-12">',
    '<header class="border-ink border-b-2 bg-yellow text-ink"><div class="page-width py-8">',
    `<p class="text-sm font-semibold">${escapeHtml(eyebrow)}</p>`,
    `<h1 class="mt-2 text-3xl font-bold">${escapeHtml(summary.heading)}</h1>`,
    leadHtml,
    '</div></header>',
    '<div class="page-width space-y-6 py-8">',
    factsHtml,
    noteHtml,
    `<p class="text-sm text-neutral-10">Fonte: <a class="underline" href="${escapeHtml(sourceHref)}" rel="noopener noreferrer">${escapeHtml(summary.source.label)}</a> (${escapeHtml(summary.source.scope)}).${escapeHtml(dataDateText)}</p>`,
    relatedHtml,
    '</div></main>',
  ]
    .filter(Boolean)
    .join('');
}

export function renderNotFoundSummaryHtml(): string {
  return [
    '<main class="min-h-dvh bg-neutral-1 text-neutral-12">',
    '<header class="border-ink border-b-2 bg-yellow text-ink"><div class="page-width py-8">',
    `<p class="text-sm font-semibold">${escapeHtml(SITE_NAME)}</p>`,
    '<h1 class="mt-2 text-3xl font-bold">Página não encontrada</h1>',
    '<p class="mt-3 max-w-[65ch]">A página que procuras não existe ou foi movida.</p>',
    '</div></header>',
    '<div class="page-width py-8"><nav aria-label="Ver também"><ul class="flex flex-wrap gap-x-5 gap-y-2 text-sm">',
    '<li><a class="underline" href="/">Início</a></li>',
    '<li><a class="underline" href="/lista">Deputados</a></li>',
    '<li><a class="underline" href="/votacoes">Votações</a></li>',
    '<li><a class="underline" href="/diplomas">Do voto à lei</a></li>',
    '<li><a class="underline" href="/initiatives">Iniciativas</a></li>',
    '</ul></nav></div></main>',
  ].join('');
}

// ---------------------------------------------------------------------------
// Structured data (JSON-LD) — strictly literal facts, no ratings
// ---------------------------------------------------------------------------

interface Crumb {
  name: string;
  path: string;
}

function buildBreadcrumbSchema(crumbs: Crumb[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: crumb.path === '/' ? `${BASE_URL}/` : `${BASE_URL}${crumb.path}`,
    })),
  };
}

function crumbsFor(loaded: LoadedPage): Crumb[] | null {
  switch (loaded.kind) {
    case 'home':
      return null;
    case 'static':
      if (loaded.path === '/partidos/comparar') {
        return [
          { name: 'Início', path: '/' },
          { name: 'Partidos', path: '/partidos' },
          { name: STATIC_PAGES['/partidos/comparar'].title, path: '/partidos/comparar' },
        ];
      }
      if (loaded.path === '/distritos/comparar') {
        return [
          { name: 'Início', path: '/' },
          { name: 'Círculos eleitorais', path: '/distritos' },
          { name: STATIC_PAGES['/distritos/comparar'].title, path: '/distritos/comparar' },
        ];
      }
      return [
        { name: 'Início', path: '/' },
        { name: STATIC_PAGES[loaded.path].title, path: loaded.path },
      ];
    case 'vote':
      return [
        { name: 'Início', path: '/' },
        { name: 'Votações', path: '/votacoes' },
        { name: loaded.preview.title, path: loaded.preview.path },
      ];
    case 'initiative':
      return [
        { name: 'Início', path: '/' },
        { name: 'Iniciativas', path: '/initiatives' },
        { name: loaded.preview.title, path: loaded.preview.path },
      ];
    case 'deputy':
      return [
        { name: 'Início', path: '/' },
        { name: 'Deputados', path: '/lista' },
        { name: loaded.preview.title, path: loaded.preview.path },
      ];
    case 'party':
      return [
        { name: 'Início', path: '/' },
        { name: 'Partidos', path: '/partidos' },
        { name: loaded.facts.acronym.trim(), path: loaded.preview.path },
      ];
    case 'district':
      return [
        { name: 'Início', path: '/' },
        { name: 'Círculos eleitorais', path: '/distritos' },
        { name: loaded.facts.name.trim(), path: loaded.preview.path },
      ];
    case 'week':
      return [
        { name: 'Início', path: '/' },
        { name: 'A tua semana', path: '/semana' },
        { name: loaded.facts.name.trim(), path: loaded.preview.path },
      ];
    case 'diploma':
      return [
        { name: 'Início', path: '/' },
        { name: 'Do voto à lei', path: '/diplomas' },
        { name: diplomaRef(loaded.facts), path: loaded.preview.path },
      ];
    case 'petition':
      return [
        { name: 'Início', path: '/' },
        { name: 'Petições', path: '/peticoes' },
        { name: petitionCode(loaded.facts), path: loaded.preview.path },
      ];
    case 'theme':
      return [
        { name: 'Início', path: '/' },
        { name: 'Temas', path: '/temas' },
        { name: THEME_TEXT[loaded.id].name, path: loaded.preview.path },
      ];
  }
}

/**
 * Structured data limited to literally true facts:
 * - BreadcrumbList on inner pages
 * - Legislation on diplomas
 * - Person (public office data only) on deputies
 * - Dataset on /dados
 */
export function buildJsonLd(loaded: LoadedPage): JsonLdBlock[] {
  const blocks: JsonLdBlock[] = [];

  const crumbs = crumbsFor(loaded);
  if (crumbs) {
    blocks.push({ data: buildBreadcrumbSchema(crumbs) });
  }

  if (loaded.kind === 'diploma') {
    const { facts, preview } = loaded;
    const ref = diplomaRef(facts);
    const datePublished = facts.is_published_dr
      ? (isoDay(facts.published_at) ?? isoDay(facts.dar_published_at))
      : isoDay(facts.dar_published_at);
    const sameAs = [
      ...new Set(
        [facts.text_url, facts.dr_url, facts.dar_url]
          .map((value) => safeExternalHttps(value))
          .filter((value): value is string => value !== null)
      ),
    ];

    const legislation: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Legislation',
      name: facts.title.trim() || preview.title,
      legislationIdentifier: ref,
      legislationType: facts.type,
      url: `${BASE_URL}${preview.path}`,
      inLanguage: 'pt-PT',
      legislationJurisdiction: {
        '@type': 'Country',
        name: 'Portugal',
      },
      legislationPassedBy: {
        '@type': 'GovernmentOrganization',
        name: SOURCE_NAME,
      },
    };
    if (datePublished) legislation.datePublished = datePublished;
    if (sameAs.length > 0) legislation.sameAs = sameAs;
    blocks.push({ data: legislation });
  }

  if (loaded.kind === 'deputy') {
    const { facts, preview } = loaded;
    const party = facts.party_acronym?.trim() || null;
    const officialUrl = safeExternalHttps(facts.deputy_source_url);
    // Public office data only: no birthDate, no photo, no private contacts, no ratings.
    const person: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: facts.name.trim(),
      url: `${BASE_URL}${preview.path}`,
      jobTitle: 'Deputado à Assembleia da República',
      workLocation: {
        '@type': 'Place',
        name: SOURCE_NAME,
        address: {
          '@type': 'PostalAddress',
          addressCountry: 'PT',
          addressLocality: 'Lisboa',
        },
      },
    };
    if (party) {
      person.affiliation = {
        '@type': 'Organization',
        name: party,
      };
    }
    if (officialUrl) {
      person.sameAs = [officialUrl];
    }
    blocks.push({ data: person, managedByHelmet: true });
  }

  if (loaded.kind === 'static' && loaded.path === '/dados') {
    const dateModified = isoDay(loaded.dataDate);
    const dataset: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: `Dados parlamentares da ${SOURCE_NAME} — ${SITE_NAME}`,
      description: STATIC_PAGES['/dados'].description,
      url: `${BASE_URL}/dados`,
      inLanguage: 'pt-PT',
      isAccessibleForFree: true,
      license: LICENSE_URL,
      creator: {
        '@type': 'Organization',
        name: SITE_NAME,
        url: BASE_URL,
      },
      publisher: {
        '@type': 'GovernmentOrganization',
        name: SOURCE_NAME,
        url: PARLIAMENT_OPEN_DATA_URL,
      },
    };
    if (dateModified) dataset.dateModified = dateModified;
    blocks.push({ data: dataset });
  }

  return blocks;
}

/** JSON serialization safe inside an HTML `<script type="application/ld+json">` element. */
export function safeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function renderJsonLdScripts(blocks: JsonLdBlock[]): string {
  return blocks
    .map((block) => {
      const attrs = block.managedByHelmet
        ? ' data-rh="true" type="application/ld+json"'
        : ' type="application/ld+json"';
      return `<script${attrs}>${safeJsonLd(block.data)}</script>`;
    })
    .join('\n    ');
}
