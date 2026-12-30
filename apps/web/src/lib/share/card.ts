import { OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH, truncate } from './html.js';
import type { SharePreview } from './previews.js';
import { BASE_URL, SITE_NAME, SOURCE_NAME } from './site.js';

/**
 * The 1200 × 630 card of a page, as the element tree `@vercel/og` draws.
 *
 * Written as plain objects instead of JSX so the function needs no JSX settings.
 * The colours are the site's own cover: directory yellow, ink and paper. No party
 * colour is used, and the groups of a vote appear in the order of the record.
 */

// The values of the tokens in src/styles/index.css; an image cannot read CSS variables.
const YELLOW = '#ffd91a';
const INK = '#16150f';
const PAPER = '#ffffff';
const SMALL_PRINT = '#5c594f';

type Style = Record<string, string | number>;

export interface CardElement {
  type: string;
  props: { style: Style; children?: CardElement[] | string };
}

function box(style: Style, children: CardElement[]): CardElement {
  return { type: 'div', props: { style: { display: 'flex', ...style }, children } };
}

function line(style: Style, text: string): CardElement {
  return { type: 'div', props: { style: { display: 'flex', ...style }, children: text } };
}

/** The day in Lisbon of a moment, as 30/12/2026. Null when there is no valid moment. */
export function formatLisbonDay(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  // Numeric parts need the time zone database only, not Portuguese locale data.
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Europe/Lisbon',
  }).format(date);
}

/** The line that says where the facts come from and of which day they are. */
export function sourceLine(dataDate: string | null | undefined): string {
  const day = formatLisbonDay(dataDate);
  return `Fonte: ${SOURCE_NAME} · Dados de ${day ?? 'data: sem dados'}`;
}

function titleSize(title: string): number {
  if (title.length <= 40) return 68;
  if (title.length <= 90) return 52;
  return 42;
}

export function buildCard(preview: SharePreview, dataDate: string | null | undefined): CardElement {
  const { card } = preview;
  const title = truncate(card.title, 150);
  const facts = card.facts.slice(0, 5);
  const factSize = facts.length > 3 ? 28 : 32;

  return box(
    {
      width: OG_IMAGE_WIDTH,
      height: OG_IMAGE_HEIGHT,
      flexDirection: 'column',
      backgroundColor: PAPER,
      color: INK,
    },
    [
      box(
        {
          height: 92,
          flexShrink: 0,
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 56px',
          backgroundColor: YELLOW,
        },
        [
          line({ fontSize: 38, letterSpacing: '-0.02em' }, SITE_NAME),
          line({ fontSize: 26 }, truncate(card.section, 54)),
        ]
      ),
      box(
        {
          flexGrow: 1,
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '0 56px',
          overflow: 'hidden',
        },
        [
          line(
            {
              fontSize: titleSize(title),
              lineHeight: 1.1,
              letterSpacing: '-0.02em',
              marginBottom: 28,
            },
            title
          ),
          ...facts.map((fact) =>
            fact.label
              ? box({ fontSize: factSize, lineHeight: 1.25, marginTop: 8 }, [
                  line({ width: 300, flexShrink: 0, color: SMALL_PRINT }, fact.label),
                  line({ flexGrow: 1, flexBasis: 0 }, truncate(fact.value, 100)),
                ])
              : line(
                  { fontSize: 34, lineHeight: 1.3, color: SMALL_PRINT },
                  truncate(fact.value, 220)
                )
          ),
        ]
      ),
      box(
        {
          height: 76,
          flexShrink: 0,
          alignItems: 'center',
          justifyContent: 'space-between',
          margin: '0 56px',
          borderTop: `4px solid ${INK}`,
          fontSize: 24,
          color: SMALL_PRINT,
        },
        [line({}, sourceLine(dataDate)), line({}, BASE_URL.replace(/^https?:\/\//, ''))]
      ),
    ]
  );
}
