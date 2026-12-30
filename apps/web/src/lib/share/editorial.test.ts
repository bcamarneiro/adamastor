import { readFileSync } from 'node:fs';
import path from 'node:path';
import { CURRENT_LEGISLATURE_LABEL as SHARED_LEGISLATURE_LABEL } from 'shared';
import { describe, expect, it, vi } from 'vitest';
import { ABOUT_MD } from '../editorial/about';
import { CONTRIBUTE_MD } from '../editorial/contribute';
import { CITATION_CONTENT, FEEDS_CONTENT, JOURNALIST_SECTIONS } from '../editorial/journalists';
import { assembleMethodologyMarkdown } from '../editorial/methodology';
import { MISSION_MD } from '../editorial/mission';
import { PRIVACIDADE_MD } from '../editorial/privacidade';
import { THEMES_METHODOLOGY_PROSE } from '../editorial/themesProse';
import {
  EDITORIAL_PATHS,
  type EditorialPath,
  renderEditorialHtml,
  renderMarkdownToHtml,
} from './editorial';
import { handleShare } from './handler';
import type { ShareBackend } from './load';
import { CURRENT_LEGISLATURE_LABEL } from './site';

const SHELL = readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');

function extractMarkdownHeadings(markdown: string): string[] {
  return [...markdown.matchAll(/^#{2,4}\s+(.+)$/gm)].map((match) => match[1].trim());
}

function stripHtmlText(html: string): string {
  const body = html.includes('<body') ? html.slice(html.indexOf('<body')) : html;
  return body
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/?(?:strong|em|code|a|span)\b[^>]*>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

const EXPECTED_HEADINGS: Record<EditorialPath, string[]> = {
  '/jornalistas': [
    'Para jornalistas',
    JOURNALIST_SECTIONS.questions.title,
    JOURNALIST_SECTIONS.feeds.title,
    FEEDS_CONTENT.readyHeading,
    FEEDS_CONTENT.builderHeading,
    FEEDS_CONTENT.builders.theme.heading,
    FEEDS_CONTENT.builders.ministry.heading,
    FEEDS_CONTENT.builders.search.heading,
    JOURNALIST_SECTIONS.cite.title,
    CITATION_CONTENT.readyHeading,
    CITATION_CONTENT.linkingHeading,
    CITATION_CONTENT.csvHeading,
    CITATION_CONTENT.licensesHeading,
    JOURNALIST_SECTIONS.beforePublishing.title,
    JOURNALIST_SECTIONS.whoMakesThis.title,
  ],
  '/metodologia': [
    'Metodologia',
    ...extractMarkdownHeadings(assembleMethodologyMarkdown(THEMES_METHODOLOGY_PROSE)),
  ],
  '/missao': ['A nossa missão', ...extractMarkdownHeadings(MISSION_MD)],
  '/about': ["Sobre o Debaixo d'olho", ...extractMarkdownHeadings(ABOUT_MD)],
  '/contribuir': ['Contribuir', ...extractMarkdownHeadings(CONTRIBUTE_MD)],
  '/privacidade': ['Política de privacidade', ...extractMarkdownHeadings(PRIVACIDADE_MD)],
};

const EXPECTED_LINKS: Record<EditorialPath, string[]> = {
  '/jornalistas': [
    '/perguntas?estado=prazo-ultrapassado',
    '/feeds/index.json',
    '/feeds/votacoes',
    '/dados#descarregar',
    '/metodologia',
    '/about',
    '/contribuir',
    'https://github.com/bcamarneiro/debaixo-dolho',
  ],
  '/metodologia': [
    '/temas',
    '/lista',
    '/dados',
    '/llms.txt',
    '/contribuir',
    'https://www.parlamento.pt/Cidadania/Paginas/DARegistoBiografico.aspx',
  ],
  '/missao': [
    '/privacidade',
    '/contribuir',
    '/metodologia',
    'https://github.com/bcamarneiro/debaixo-dolho',
  ],
  '/about': ['https://github.com/bcamarneiro/debaixo-dolho'],
  '/contribuir': [
    'https://github.com/bcamarneiro/debaixo-dolho/issues',
    'https://github.com/bcamarneiro/debaixo-dolho/issues/new',
  ],
  '/privacidade': [
    'https://github.com/bcamarneiro/debaixo-dolho',
    'https://github.com/bcamarneiro/debaixo-dolho/issues',
  ],
};

function stubBackend(): ShareBackend {
  return {
    supabaseUrl: 'https://sample-project.supabase.co',
    supabaseKey: 'sample-public-key',
    fetch: vi.fn(
      async () =>
        new Response(JSON.stringify([{ last_synced_at: '2026-12-30T07:00:00+00:00' }]), {
          status: 200,
        })
    ) as unknown as typeof fetch,
  };
}

describe('editorial HTML on the server', () => {
  it('keeps the legislature label in sync with the shared package', () => {
    expect(CURRENT_LEGISLATURE_LABEL).toBe(SHARED_LEGISLATURE_LABEL);
  });

  it.each(
    EDITORIAL_PATHS
  )('%s sends every heading, expected links and full text in the server HTML', async (routePath) => {
    const response = await handleShare(
      new Request(`https://debaixodolho.pt/api/share?path=${routePath}`),
      {
        backend: stubBackend(),
        loadShell: async () => SHELL,
      }
    );
    expect(response.status).toBe(200);
    const html = await response.text();
    const plainText = stripHtmlText(html);

    for (const heading of EXPECTED_HEADINGS[routePath]) {
      expect(plainText, `${routePath} missing heading "${heading}"`).toContain(heading);
    }

    for (const href of EXPECTED_LINKS[routePath]) {
      expect(html, `${routePath} missing link "${href}"`).toContain(`href="${href}"`);
    }

    if (routePath === '/about') {
      // /about is shorter than 1,500 chars; verify all of its editorial text is present.
      const aboutPlain = ABOUT_MD.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/^#{1,6}\s+/gm, '')
        .replace(/^-\s+/gm, '')
        .replace(/\*\*/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      expect(plainText).toContain(aboutPlain);
    } else {
      expect(plainText.length, routePath).toBeGreaterThan(1500);
    }
  });

  it('adds #temas anchor id on /metodologia and preserves tables, lists and code blocks', () => {
    const methodologyHtml = renderEditorialHtml('/metodologia') ?? '';
    expect(methodologyHtml).toContain('<h2 id="temas">Temas</h2>');
    expect(methodologyHtml).toContain('<table');
    expect(methodologyHtml).toContain('<th scope="col">Fonte</th>');

    const contributeHtml = renderEditorialHtml('/contribuir') ?? '';
    expect(contributeHtml).toContain('<ol>');
    expect(contributeHtml).toContain('<ul>');
    expect(contributeHtml).toContain('<pre tabindex="0"><code>');
    expect(contributeHtml).toContain('<table');
  });

  it('escapes hostile HTML and blocks unsafe link protocols in Markdown', () => {
    const rendered = renderMarkdownToHtml(
      '## <script>x</script>\n\nTexto [mau](javascript:alert(1)) e [bom](/dados).'
    );
    expect(rendered).not.toContain('<script>');
    expect(rendered).not.toContain('javascript:');
    expect(rendered).toContain('&lt;script&gt;x&lt;/script&gt;');
    expect(rendered).toContain('href="/dados"');
  });
});
