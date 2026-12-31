import { describe, expect, it } from 'vitest';
import type { LoadedPage } from './load';
import {
  deputyPreview,
  diplomaPreview,
  districtPreview,
  homePreview,
  initiativePreview,
  partyPreview,
  petitionPreview,
  staticPagePreview,
  themePreview,
  votePreview,
} from './previews';
import { BASE_URL } from './site';
import {
  buildJsonLd,
  buildSummary,
  renderJsonLdScripts,
  renderNotFoundSummaryHtml,
  renderSummaryHtml,
  safeHref,
  safeJsonLd,
} from './summary';

const DEPUTY_ID = '11111111-2222-4333-8444-555555555555';
const DATA_DATE = '2026-03-16T07:00:00+00:00';

const VOTE_FACTS = {
  external_id: 'V-420',
  voted_at: '2026-03-15',
  result: 'approved',
  is_unanimous: false,
  parties_favor: ['PSD', 'PS'],
  parties_against: ['CH'],
  parties_abstain: [],
  initiatives: {
    external_id: '300123',
    number: '123/XVII',
    type: 'Projeto de Lei',
    title: 'Regime de exemplo',
  },
};

const DIPLOMA_FACTS = {
  external_id: 'D-900',
  type: 'Lei',
  number: '12',
  civil_year: 2026,
  title: 'Aprova o regime de exemplo',
  is_published_dr: true,
  published_at: '2026-04-02',
  dr_number: '65',
  dr_type: 'DR I série',
  dar_published_at: '2026-03-20',
  legislature: 17,
  text_url: 'https://www.parlamento.pt/texto/D-900.pdf',
  dr_url: 'https://diariodarepublica.pt/dr/detalhe/lei/12-2026',
  dar_url: null,
};

const DEPUTY_FACTS = {
  id: DEPUTY_ID,
  name: 'Maria Exemplo da Silva',
  short_name: 'Maria Exemplo',
  party_acronym: 'PS',
  district_name: 'Braga',
  district_slug: 'braga',
  deputy_source_url: 'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=7001',
  legislature: 17,
  attendance_rate: 93.3,
  meetings_attended: 42,
  meetings_total: 45,
  proposal_count: 8,
};

const PETITION_FACTS = {
  external_id: 'P-77',
  number: '77',
  session: '1',
  legislature_roman: 'XVII',
  subject: 'Pede a revisão do regime de exemplo',
  status: 'Em apreciação',
  entered_at: '2026-01-20',
};

const ALL_PAGES: LoadedPage[] = [
  { kind: 'home', preview: homePreview(), dataDate: DATA_DATE },
  { kind: 'static', path: '/dados', preview: staticPagePreview('/dados'), dataDate: DATA_DATE },
  {
    kind: 'static',
    path: '/partidos/comparar',
    preview: staticPagePreview('/partidos/comparar'),
    dataDate: DATA_DATE,
  },
  { kind: 'theme', id: 'habitacao', preview: themePreview('habitacao'), dataDate: DATA_DATE },
  { kind: 'vote', facts: VOTE_FACTS, preview: votePreview(VOTE_FACTS), dataDate: DATA_DATE },
  {
    kind: 'initiative',
    facts: {
      external_id: '300123',
      title: 'Altera o regime de exemplo',
      number: '45',
      type: 'J',
      type_desc: 'Projeto de Lei',
      status: 'Votação na generalidade',
      submitted_at: '2026-02-01',
      legislature: 17,
      source_url:
        'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=300123',
    },
    preview: initiativePreview({
      external_id: '300123',
      title: 'Altera o regime de exemplo',
      number: '45',
      type: 'J',
      type_desc: 'Projeto de Lei',
      status: 'Votação na generalidade',
      submitted_at: '2026-02-01',
    }),
    dataDate: DATA_DATE,
  },
  {
    kind: 'deputy',
    facts: DEPUTY_FACTS,
    preview: deputyPreview(DEPUTY_FACTS),
    dataDate: DATA_DATE,
  },
  {
    kind: 'party',
    facts: { acronym: 'PS', name: 'Partido Socialista', deputy_count: 58 },
    preview: partyPreview({ acronym: 'PS', name: 'Partido Socialista', deputy_count: 58 }),
    dataDate: DATA_DATE,
  },
  {
    kind: 'district',
    facts: { name: 'Lisboa', slug: 'lisboa', deputy_count: 48 },
    preview: districtPreview({ name: 'Lisboa', slug: 'lisboa', deputy_count: 48 }),
    dataDate: DATA_DATE,
  },
  {
    kind: 'diploma',
    facts: DIPLOMA_FACTS,
    preview: diplomaPreview(DIPLOMA_FACTS),
    dataDate: DATA_DATE,
  },
  {
    kind: 'petition',
    facts: PETITION_FACTS,
    preview: petitionPreview(PETITION_FACTS),
    dataDate: DATA_DATE,
  },
];

describe('safeHref', () => {
  it('allows https, http, and relative site paths, and blocks javascript/protocol-relative URLs', () => {
    expect(safeHref('https://www.parlamento.pt/x')).toBe('https://www.parlamento.pt/x');
    expect(safeHref('/votacoes/V-420')).toBe('/votacoes/V-420');
    expect(safeHref('javascript:alert(1)')).toBeNull();
    expect(safeHref('data:text/html,<script>')).toBeNull();
    expect(safeHref('//evil.example/x')).toBeNull();
    expect(safeHref('')).toBeNull();
  });
});

describe('semantic page summaries', () => {
  it.each(
    ALL_PAGES
  )('builds a compact, semantic summary with h1, source, date and related links for $kind', (page) => {
    const html = renderSummaryHtml(buildSummary(page));

    expect(html).toContain('<main');
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain('Fonte: <a');
    expect(html).toContain('16/03/2026');
    expect(html).toContain('<nav aria-label="Ver também">');
    // Without its lists: small enough not to bloat the initial HTML document.
    expect(html.length).toBeLessThan(5000);
  });

  it('links the theme of taxes to the site about taxes, and no other theme', () => {
    const summaryOfTheme = (id: string) =>
      renderSummaryHtml(
        buildSummary({ kind: 'theme', id, preview: themePreview(id), dataDate: DATA_DATE })
      );
    expect(summaryOfTheme('impostos')).toContain('href="https://quantopago.pt/"');
    expect(summaryOfTheme('habitacao')).not.toContain('quantopago.pt');
  });

  it('states plenary scope for deputy attendance and writes "sem dados" when missing, never 0%', () => {
    const withAttendance = renderSummaryHtml(
      buildSummary({
        kind: 'deputy',
        facts: DEPUTY_FACTS,
        preview: deputyPreview(DEPUTY_FACTS),
        dataDate: DATA_DATE,
      })
    );
    expect(withAttendance).toContain('42 em 45 reuniões plenárias (93,3 %)');
    expect(withAttendance).toContain('Presenças contam apenas reuniões plenárias.');
    expect(withAttendance).toContain('href="/partidos/ps"');
    expect(withAttendance).toContain('href="/distrito/braga"');

    const missingAttendance = renderSummaryHtml(
      buildSummary({
        kind: 'deputy',
        facts: { ...DEPUTY_FACTS, meetings_total: 0, meetings_attended: 0, attendance_rate: 0 },
        preview: deputyPreview(DEPUTY_FACTS),
        dataDate: null,
      })
    );
    expect(missingAttendance).toContain(
      '<dt class="text-sm text-neutral-10">Presenças em plenário</dt><dd class="font-semibold">sem dados</dd>'
    );
    expect(missingAttendance).toContain('Data dos dados: sem dados.');
  });

  it('links a vote summary to its originating initiative and official parlamento.pt record', () => {
    const html = renderSummaryHtml(
      buildSummary({
        kind: 'vote',
        facts: VOTE_FACTS,
        preview: votePreview(VOTE_FACTS),
        dataDate: DATA_DATE,
      })
    );
    expect(html).toContain('href="/initiatives/300123/details"');
    expect(html).toContain('DetalheIniciativa.aspx?BID=300123');
    expect(html).toContain('Os votos são registados por grupo parlamentar');
  });

  it('escapes hostile strings and rejects unsafe source URLs', () => {
    const hostile = {
      ...DEPUTY_FACTS,
      name: '<script>alert(1)</script> & "aspas"',
      deputy_source_url: 'javascript:alert(2)',
    };
    const html = renderSummaryHtml(
      buildSummary({
        kind: 'deputy',
        facts: hostile,
        preview: deputyPreview(hostile),
        dataDate: DATA_DATE,
      })
    );
    expect(html).not.toContain('<script');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;aspas&quot;');
    expect(html).toContain('https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx');
  });

  it('offers to skip the navigation before any other link', () => {
    const html = renderNotFoundSummaryHtml();
    expect(html.match(/<a [^>]*>[^<]*/)?.[0]).toContain('href="#conteudo">Saltar para o conteúdo');
    expect(html).toContain('<main id="conteudo" tabindex="-1"');
  });

  it('renders a clean semantic 404 summary', () => {
    const html = renderNotFoundSummaryHtml();
    expect(html).toContain('Página não encontrada');
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain('href="/"');
  });
});

describe('structured data (JSON-LD)', () => {
  it('emits valid JSON-LD with no ratings across every page kind', () => {
    for (const page of ALL_PAGES) {
      const blocks = buildJsonLd(page);
      const rendered = renderJsonLdScripts(blocks);
      const scripts = [...rendered.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
      expect(scripts).toHaveLength(blocks.length);

      for (const [, body] of scripts) {
        const parsed = JSON.parse(body) as Record<string, unknown>;
        expect(parsed['@context']).toBe('https://schema.org');
        expect(typeof parsed['@type']).toBe('string');
        expect(body).not.toMatch(/Rating|ratingValue|work_score|grade/i);
      }
    }
  });

  it('describes the site on / and emits BreadcrumbList only on inner pages', () => {
    const home = buildJsonLd(ALL_PAGES[0]);
    expect(home.map((block) => block.data['@type'])).toEqual(['Organization', 'WebSite']);
    // The landing page writes the same Organization, so Helmet replaces it instead of adding one.
    expect(home[0].managedByHelmet).toBe(true);

    const voteBlocks = buildJsonLd({
      kind: 'vote',
      facts: VOTE_FACTS,
      preview: votePreview(VOTE_FACTS),
      dataDate: DATA_DATE,
    });
    expect(voteBlocks).toHaveLength(1);
    expect(voteBlocks[0].data).toEqual({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Início', item: `${BASE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Votações', item: `${BASE_URL}/votacoes` },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'Regime de exemplo',
          item: `${BASE_URL}/votacoes/V-420`,
        },
      ],
    });
  });

  it('emits Legislation for diplomas with only literally true fields and no invented dates', () => {
    const blocks = buildJsonLd({
      kind: 'diploma',
      facts: DIPLOMA_FACTS,
      preview: diplomaPreview(DIPLOMA_FACTS),
      dataDate: DATA_DATE,
    });
    const legislation = blocks.find((b) => b.data['@type'] === 'Legislation')?.data;
    expect(legislation).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Legislation',
      name: 'Aprova o regime de exemplo',
      legislationIdentifier: 'Lei n.º 12/2026',
      legislationType: 'Lei',
      url: `${BASE_URL}/diplomas/D-900`,
      inLanguage: 'pt-PT',
      legislationJurisdiction: { '@type': 'Country', name: 'Portugal' },
      legislationPassedBy: { '@type': 'GovernmentOrganization', name: 'Assembleia da República' },
      datePublished: '2026-04-02',
      sameAs: [
        'https://www.parlamento.pt/texto/D-900.pdf',
        'https://diariodarepublica.pt/dr/detalhe/lei/12-2026',
      ],
    });

    const undatedFacts = {
      ...DIPLOMA_FACTS,
      is_published_dr: false,
      published_at: null,
      dar_published_at: null,
      text_url: 'javascript:evil()',
      dr_url: null,
      dar_url: null,
    };
    const undated = buildJsonLd({
      kind: 'diploma',
      facts: undatedFacts,
      preview: diplomaPreview(undatedFacts),
      dataDate: null,
    }).find((b) => b.data['@type'] === 'Legislation')?.data;
    expect(undated).not.toHaveProperty('datePublished');
    expect(undated).not.toHaveProperty('sameAs');
  });

  it('emits Person for deputies with public office data only (no birthDate, photo or ratings)', () => {
    const blocks = buildJsonLd({
      kind: 'deputy',
      facts: DEPUTY_FACTS,
      preview: deputyPreview(DEPUTY_FACTS),
      dataDate: DATA_DATE,
    });
    const personBlock = blocks.find((b) => b.data['@type'] === 'Person');
    expect(personBlock?.managedByHelmet).toBe(true);
    expect(personBlock?.data).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: 'Maria Exemplo da Silva',
      url: `${BASE_URL}/deputado/${DEPUTY_ID}`,
      jobTitle: 'Deputado à Assembleia da República',
      workLocation: {
        '@type': 'Place',
        name: 'Assembleia da República',
        address: {
          '@type': 'PostalAddress',
          addressCountry: 'PT',
          addressLocality: 'Lisboa',
        },
      },
      affiliation: { '@type': 'Organization', name: 'PS' },
      sameAs: ['https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=7001'],
    });
    expect(personBlock?.data).not.toHaveProperty('birthDate');
    expect(personBlock?.data).not.toHaveProperty('image');
    expect(personBlock?.data).not.toHaveProperty('email');
  });

  it('emits Dataset for /dados with real dateModified only when known', () => {
    const withDate = buildJsonLd({
      kind: 'static',
      path: '/dados',
      preview: staticPagePreview('/dados'),
      dataDate: DATA_DATE,
    }).find((b) => b.data['@type'] === 'Dataset')?.data;
    expect(withDate?.['@type']).toBe('Dataset');
    expect(withDate?.isAccessibleForFree).toBe(true);
    expect(withDate?.dateModified).toBe('2026-03-16');

    const withoutDate = buildJsonLd({
      kind: 'static',
      path: '/dados',
      preview: staticPagePreview('/dados'),
      dataDate: null,
    }).find((b) => b.data['@type'] === 'Dataset')?.data;
    expect(withoutDate).not.toHaveProperty('dateModified');
  });

  it('escapes </script> inside JSON-LD while remaining valid JSON', () => {
    const raw = safeJsonLd({
      '@context': 'https://schema.org',
      '@type': 'Thing',
      name: '</script><script>alert("xss")</script> & \u2028',
    });
    expect(raw).not.toContain('</script>');
    expect(raw).not.toContain('<script>');
    expect(JSON.parse(raw).name).toBe('</script><script>alert("xss")</script> & \u2028');
  });
});
