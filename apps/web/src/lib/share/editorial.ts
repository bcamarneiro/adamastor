import { ABOUT_MD } from '../editorial/about.js';
import { CONTRIBUTE_MD } from '../editorial/contribute.js';
import {
  BEFORE_PUBLISHING_CONTENT,
  buildFixedFeedUrl,
  CITATION_CONTENT,
  CITATION_TEMPLATE,
  FEEDS_CONTENT,
  FIXED_FEEDS,
  JOURNALIST_QUESTIONS,
  JOURNALIST_SECTIONS,
  JOURNALIST_TOC,
  WHO_MAKES_THIS_CONTENT,
} from '../editorial/journalists.js';
import { assembleMethodologyMarkdown } from '../editorial/methodology.js';
import { MISSION_MD } from '../editorial/mission.js';
import { PRIVACIDADE_MD } from '../editorial/privacidade.js';
import type { RichText } from '../editorial/richText.js';
import { THEMES_METHODOLOGY_PROSE } from '../editorial/themesProse.js';
import { escapeHtml } from './html.js';
import type { StaticPagePath } from './previews.js';

/**
 * Full semantic HTML for the editorial pages (`/jornalistas`, `/metodologia`, `/missao`,
 * `/about`, `/contribuir`, `/privacidade`), rendered from the same single-source modules
 * the React pages import. Runs directly in Node with zero external dependencies.
 */

export const EDITORIAL_PATHS = [
  '/jornalistas',
  '/metodologia',
  '/missao',
  '/about',
  '/contribuir',
  '/privacidade',
] as const satisfies readonly StaticPagePath[];

export type EditorialPath = (typeof EDITORIAL_PATHS)[number];

const LINK_CLASS = 'link';

/** Allows http(s) URLs, site-relative paths, and in-page `#anchor` links. */
function safeEditorialHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^https?:\/\/[^\s<>"]+$/i.test(trimmed)) return trimmed;
  if (/^\/(?!\/)[^\s<>"]*$/.test(trimmed)) return trimmed;
  if (/^#[A-Za-z0-9_-]+$/.test(trimmed)) return trimmed;
  return null;
}

function isExternalHref(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

function renderAnchor(labelHtml: string, rawHref: string, className = LINK_CLASS): string {
  const href = safeEditorialHref(rawHref);
  if (!href) return labelHtml;
  const rel = isExternalHref(href) ? ' rel="noopener noreferrer"' : '';
  return `<a class="${className}" href="${escapeHtml(href)}"${rel}>${labelHtml}</a>`;
}

function headingId(text: string): string | undefined {
  return /^\p{L}+$/u.test(text) ? text.toLowerCase() : undefined;
}

// ---------------------------------------------------------------------------
// Zero-dependency Markdown -> semantic HTML (headings, lists, tables, code, links)
// ---------------------------------------------------------------------------

function formatEmphasis(escaped: string): string {
  return escaped
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

function renderInlineSegment(segment: string): string {
  const linkRe = /\[([^\]]+)\]\(([^)]+)\)/g;
  let result = '';
  let lastIndex = 0;
  for (const match of segment.matchAll(linkRe)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      result += formatEmphasis(escapeHtml(segment.slice(lastIndex, index)));
    }
    const labelHtml = formatEmphasis(escapeHtml(match[1]));
    result += renderAnchor(labelHtml, match[2]);
    lastIndex = index + match[0].length;
  }
  if (lastIndex < segment.length) {
    result += formatEmphasis(escapeHtml(segment.slice(lastIndex)));
  }
  return result;
}

/** Formats inline Markdown (`code`, `[links](url)`, `**bold**`, `*italic*`), escaping all text. */
export function renderInlineMarkdown(source: string): string {
  const codeRe = /`([^`]+)`/g;
  let result = '';
  let lastIndex = 0;
  for (const match of source.matchAll(codeRe)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      result += renderInlineSegment(source.slice(lastIndex, index));
    }
    result += `<code>${escapeHtml(match[1])}</code>`;
    lastIndex = index + match[0].length;
  }
  if (lastIndex < source.length) {
    result += renderInlineSegment(source.slice(lastIndex));
  }
  return result;
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?[\s:-]+(?:\|[\s:-]+)+\|?$/.test(trimmed) && trimmed.includes('-');
}

function isBlockStarter(line: string, nextLine: string | undefined): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (/^#{2,4}\s+/.test(trimmed)) return true;
  if (/^---+$/.test(trimmed)) return true;
  if (/^```/.test(trimmed)) return true;
  if (/^[-*]\s+/.test(trimmed)) return true;
  if (/^\d+\.\s+/.test(trimmed)) return true;
  if (trimmed.includes('|') && nextLine !== undefined && isTableSeparator(nextLine)) return true;
  return false;
}

/** Converts the Markdown subset used by the editorial pages into semantic, escaped HTML. */
export function renderMarkdownToHtml(markdown: string): string {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      i += 1;
      const codeLines: string[] = [];
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      out.push(`<pre tabindex="0"><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
      continue;
    }

    // Horizontal rule (omitted directly before h2, matching ContentPage)
    if (/^---+$/.test(trimmed)) {
      let next = i + 1;
      while (next < lines.length && !lines[next].trim()) next += 1;
      if (next >= lines.length || !/^##\s+/.test(lines[next].trim())) {
        out.push('<hr />');
      }
      i += 1;
      continue;
    }

    // Headings h2..h4
    const headingMatch = /^(#{2,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const rawText = headingMatch[2].trim();
      const id = level === 2 ? headingId(rawText) : undefined;
      const idAttr = id ? ` id="${escapeHtml(id)}"` : '';
      out.push(`<h${level}${idAttr}>${renderInlineMarkdown(rawText)}</h${level}>`);
      i += 1;
      continue;
    }

    // GFM pipe table
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(trimmed);
      const firstHeader = headers[0] ?? '';
      const label = firstHeader ? `Tabela: ${firstHeader}` : 'Tabela';
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|')) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      const headHtml = headers
        .map((cell) => `<th scope="col">${renderInlineMarkdown(cell)}</th>`)
        .join('');
      const bodyHtml = rows
        .map(
          (row) =>
            `<tr>${row.map((cell) => `<td>${renderInlineMarkdown(cell)}</td>`).join('')}</tr>`
        )
        .join('');
      out.push(
        `<section class="table-scroll" tabindex="0" aria-label="${escapeHtml(label)}"><table><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></section>`
      );
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const content = lines[i].replace(/^\s*[-*]\s+/, '').trim();
        items.push(`<li>${renderInlineMarkdown(content)}</li>`);
        i += 1;
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // Ordered list (supporting nested unordered sub-items indented underneath)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const content = lines[i].trim().replace(/^\d+\.\s+/, '');
        i += 1;
        const subItems: string[] = [];
        while (i < lines.length && /^\s+[-*]\s+/.test(lines[i])) {
          subItems.push(
            `<li>${renderInlineMarkdown(lines[i].replace(/^\s+[-*]\s+/, '').trim())}</li>`
          );
          i += 1;
        }
        const nested = subItems.length > 0 ? `<ul>${subItems.join('')}</ul>` : '';
        items.push(`<li>${renderInlineMarkdown(content)}${nested}</li>`);
      }
      out.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (i < lines.length && !isBlockStarter(lines[i], lines[i + 1])) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    if (paraLines.length > 0) {
      out.push(`<p>${renderInlineMarkdown(paraLines.join(' '))}</p>`);
    } else {
      i += 1;
    }
  }

  return out.join('');
}

// ---------------------------------------------------------------------------
// Journalists page (structured single source -> semantic HTML)
// ---------------------------------------------------------------------------

function renderRichTextHtml(runs: RichText): string {
  return runs
    .map((run) => {
      if (typeof run === 'string') return escapeHtml(run);
      switch (run.kind) {
        case 'strong':
          return `<strong>${escapeHtml(run.text)}</strong>`;
        case 'em':
          return `<em>${escapeHtml(run.text)}</em>`;
        case 'code':
          return `<code>${escapeHtml(run.text)}</code>`;
        case 'link':
          return renderAnchor(escapeHtml(run.label), run.href);
        default:
          return '';
      }
    })
    .join('');
}

function renderJournalistsHtml(): string {
  const tocLinks = JOURNALIST_TOC.map(
    (section) =>
      `<li>${renderAnchor(escapeHtml(section.title), `#${section.id}`, 'link inline-flex min-h-6 items-center')}</li>`
  ).join('');

  const questionItems = JOURNALIST_QUESTIONS.map(
    (item) =>
      `<li class="py-3">${renderAnchor(escapeHtml(item.question), item.to, 'link font-semibold')}<p class="mt-1 max-w-[75ch] text-sm text-neutral-10">${escapeHtml(item.detail)}</p></li>`
  ).join('');

  const fixedFeedItems = FIXED_FEEDS.map((feed) => {
    const url = buildFixedFeedUrl(feed.kind);
    return `<li class="py-3"><p class="font-semibold">${escapeHtml(feed.title)}</p><p class="mt-1 max-w-[75ch] text-sm text-neutral-10">${escapeHtml(feed.description)}</p><p class="mt-1 font-mono text-xs">${renderAnchor(escapeHtml(url), feed.path)}</p></li>`;
  }).join('');

  const deputyFeedItem = `<li class="py-3"><p class="font-semibold">${escapeHtml(FEEDS_CONTENT.deputyFeed.title)}</p><p class="mt-1 max-w-[75ch] text-sm text-neutral-10">${renderRichTextHtml(FEEDS_CONTENT.deputyFeed.description)}</p></li>`;

  const csvItems = CITATION_CONTENT.csvDownloads
    .map(
      (item) =>
        `<li class="py-3">${renderAnchor(escapeHtml(item.label), item.to, 'link font-semibold')}<p class="mt-1 max-w-[75ch] text-sm text-neutral-10">${escapeHtml(item.description)}</p></li>`
    )
    .join('');

  const beforeItems = BEFORE_PUBLISHING_CONTENT.items
    .map((item) => `<li>${renderRichTextHtml(item)}</li>`)
    .join('');

  const beforeLinks = BEFORE_PUBLISHING_CONTENT.links
    .map((link) => renderAnchor(escapeHtml(link.label), link.to, 'link font-semibold'))
    .join(' ');

  const whoParagraphs = WHO_MAKES_THIS_CONTENT.paragraphs
    .map((paragraph) => `<p>${renderRichTextHtml(paragraph)}</p>`)
    .join('');

  return [
    `<nav aria-label="Secções desta página"><ul class="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">${tocLinks}</ul></nav>`,
    '<div class="space-y-10">',
    // 1. O que podes encontrar
    `<section id="${JOURNALIST_SECTIONS.questions.id}"><h2 class="text-2xl font-bold">${escapeHtml(JOURNALIST_SECTIONS.questions.title)}</h2><p class="mt-2 max-w-[75ch] text-sm text-neutral-10">${escapeHtml(JOURNALIST_SECTIONS.questions.note)}</p><ul class="mt-3 divide-y divide-neutral-5">${questionItems}</ul></section>`,
    // 2. Seguir um assunto
    `<section id="${JOURNALIST_SECTIONS.feeds.id}" class="space-y-6"><h2 class="text-2xl font-bold">${escapeHtml(JOURNALIST_SECTIONS.feeds.title)}</h2><p class="max-w-[75ch] text-sm text-neutral-10">${escapeHtml(JOURNALIST_SECTIONS.feeds.note)}</p>`,
    `<div><h3 class="text-lg font-bold">${escapeHtml(FEEDS_CONTENT.readyHeading)}</h3><p class="mt-1 max-w-[75ch] text-sm text-neutral-10">${renderRichTextHtml(FEEDS_CONTENT.readyIntro)}</p><ul class="mt-3 divide-y divide-neutral-5">${fixedFeedItems}${deputyFeedItem}</ul></div>`,
    `<div class="space-y-4"><h3 class="text-lg font-bold">${escapeHtml(FEEDS_CONTENT.builderHeading)}</h3><p class="max-w-[75ch] text-sm text-neutral-10">${escapeHtml(FEEDS_CONTENT.builderIntro)}</p>`,
    `<div><h4 class="font-bold">${escapeHtml(FEEDS_CONTENT.builders.theme.heading)}</h4><p class="mt-1 max-w-[75ch] text-sm text-neutral-10">${escapeHtml(FEEDS_CONTENT.builders.theme.description)}</p></div>`,
    `<div><h4 class="font-bold">${escapeHtml(FEEDS_CONTENT.builders.ministry.heading)}</h4><p class="mt-1 max-w-[75ch] text-sm text-neutral-10">${escapeHtml(FEEDS_CONTENT.builders.ministry.description)}</p></div>`,
    `<div><h4 class="font-bold">${escapeHtml(FEEDS_CONTENT.builders.search.heading)}</h4><p class="mt-1 max-w-[75ch] text-sm text-neutral-10">${escapeHtml(FEEDS_CONTENT.builders.search.description)}</p><p class="mt-1 max-w-[75ch] text-sm text-neutral-10">${escapeHtml(FEEDS_CONTENT.builders.search.hint)}</p></div>`,
    '</div></section>',
    // 3. Citar
    `<section id="${JOURNALIST_SECTIONS.cite.id}" class="space-y-6"><h2 class="text-2xl font-bold">${escapeHtml(JOURNALIST_SECTIONS.cite.title)}</h2><p class="max-w-[75ch] text-sm text-neutral-10">${escapeHtml(JOURNALIST_SECTIONS.cite.note)}</p>`,
    `<div><h3 class="text-lg font-bold">${escapeHtml(CITATION_CONTENT.readyHeading)}</h3><p class="mt-1 max-w-[75ch] text-sm text-neutral-10">${renderRichTextHtml(CITATION_CONTENT.readyIntro)}</p><blockquote class="mt-3 max-w-[75ch] border-l-2 border-neutral-12 pl-4">${escapeHtml(CITATION_TEMPLATE)}</blockquote></div>`,
    `<div><h3 class="text-lg font-bold">${escapeHtml(CITATION_CONTENT.linkingHeading)}</h3><ul class="mt-2 max-w-[75ch] list-disc space-y-2 pl-5">${CITATION_CONTENT.linkingItems.map((item) => `<li>${renderRichTextHtml(item)}</li>`).join('')}</ul></div>`,
    `<div><h3 class="text-lg font-bold">${escapeHtml(CITATION_CONTENT.csvHeading)}</h3><p class="mt-1 max-w-[75ch] text-sm text-neutral-10">${renderRichTextHtml(CITATION_CONTENT.csvIntro)}</p><ul class="mt-3 divide-y divide-neutral-5">${csvItems}</ul></div>`,
    `<div class="space-y-2"><h3 class="text-lg font-bold">${escapeHtml(CITATION_CONTENT.licensesHeading)}</h3>${CITATION_CONTENT.licensesParagraphs.map((p) => `<p class="max-w-[75ch] text-sm">${renderRichTextHtml(p)}</p>`).join('')}</div>`,
    '</section>',
    // 4. Antes de publicares
    `<section id="${JOURNALIST_SECTIONS.beforePublishing.id}" class="space-y-4"><h2 class="text-2xl font-bold">${escapeHtml(JOURNALIST_SECTIONS.beforePublishing.title)}</h2><p class="max-w-[75ch] text-sm text-neutral-10">${escapeHtml(JOURNALIST_SECTIONS.beforePublishing.note)}</p><ul class="max-w-[75ch] list-disc space-y-2 pl-5">${beforeItems}</ul><p class="flex flex-wrap gap-x-6 gap-y-2 text-sm">${beforeLinks}</p></section>`,
    // 5. Quem faz isto
    `<section id="${JOURNALIST_SECTIONS.whoMakesThis.id}" class="space-y-4"><h2 class="text-2xl font-bold">${escapeHtml(JOURNALIST_SECTIONS.whoMakesThis.title)}</h2><div class="max-w-[75ch] space-y-3">${whoParagraphs}</div></section>`,
    '</div>',
  ].join('');
}

const MARKDOWN_PAGES: Partial<Record<EditorialPath, () => string>> = {
  '/metodologia': () => assembleMethodologyMarkdown(THEMES_METHODOLOGY_PROSE),
  '/missao': () => MISSION_MD,
  '/about': () => ABOUT_MD,
  '/contribuir': () => CONTRIBUTE_MD,
  '/privacidade': () => PRIVACIDADE_MD,
};

/** Full semantic HTML body for an editorial route, or null for non-editorial pages. */
export function renderEditorialHtml(path: StaticPagePath): string | null {
  if (path === '/jornalistas') {
    return renderJournalistsHtml();
  }
  const getMarkdown = MARKDOWN_PAGES[path as EditorialPath];
  if (!getMarkdown) return null;
  return `<article class="prose">${renderMarkdownToHtml(getMarkdown())}</article>`;
}
