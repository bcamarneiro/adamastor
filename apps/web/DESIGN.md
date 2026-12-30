---
name: Debaixo d'olho
description: A telephone directory for the Portuguese Parliament, in yellow and black.
colors:
  yellow: "#ffd91a"
  yellow-deep: "#f2c500"
  ink: "#16150f"
  ink-hover: "#35332b"
  paper: "#ffffff"
  paper-shade: "#eeede8"
  blank: "#e4e2db"
  hairline: "#d5d3ca"
  pencil: "#7f7c71"
  small-print: "#5c594f"
  danger: "#a3210f"
  map-few: "#fff0a3"
  map-many: "#b58f00"
  map-most: "#3b3000"
typography:
  display:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(3.5rem, 6.6vw, 6rem)"
    fontWeight: 750
    lineHeight: 0.98
    letterSpacing: "-0.025em"
    fontVariation: "'wdth' 114"
  page-title:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "3.75rem"
    fontWeight: 750
    lineHeight: 1
    letterSpacing: "-0.025em"
    fontVariation: "'wdth' 114"
  heading:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: "-0.015em"
    fontVariation: "'wdth' 108"
  body:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  listing:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.25
    fontFeature: "'tnum'"
    fontVariation: "'wdth' 80"
  label:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
  code:
    fontFamily: "ui-monospace, Menlo, Consolas, monospace"
    fontSize: "0.875em"
    fontWeight: 400
rounded:
  none: "0"
spacing:
  gutter: "1rem"
  gutter-wide: "2rem"
  column-gap: "2.5rem"
  touch: "2.75rem"
  header: "3.5rem"
  measure: "76rem"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
    padding: "0.5rem 1.125rem"
    height: "{spacing.touch}"
  button-primary-on-yellow: { backgroundColor: "{colors.ink}", textColor: "{colors.yellow}" }
  button-primary-on-yellow-hover: { backgroundColor: "{colors.ink-hover}" }
  button-outline: { textColor: "{colors.ink}", padding: "0.5rem 1.125rem", height: "{spacing.touch}" }
  button-outline-hover: { backgroundColor: "{colors.paper-shade}" }
  field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    padding: "0.375rem 0.75rem"
    height: "{spacing.touch}"
  postcode-field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    padding: "0 1rem"
    height: "{spacing.header}"
  nav-tab-active: { backgroundColor: "{colors.ink}", textColor: "{colors.yellow}", typography: "{typography.listing}" }
  nav-tab-hover: { backgroundColor: "{colors.yellow-deep}" }
  listing-row: { textColor: "{colors.ink}", typography: "{typography.listing}", height: "{spacing.touch}" }
  listing-row-hover: { backgroundColor: "{colors.yellow}", textColor: "{colors.ink}" }
---

# Design System: Debaixo d'olho

## Overview
**Creative North Star: "The phone book of Parliament"**

The Parliament is a telephone directory. You look someone up, read the line and check the source; the book never says who is best. Yellow covers own whole regions of the screen, white pages carry the listings, and a black thumb index runs down the edge. The visitor finds their circle, then the name, then the figures.

The voice is print: square, flat, dense and plain. Hierarchy comes from one typeface changing width, from heavy black rules and from large fields of colour.

**Key Characteristics:**
- Yellow cover edge to edge, navigation included, over white listing pages.
- Guide words, letter blocks and a thumb index on the full list.
- Dot leaders running from a name to its figure.
- Boxes of mixed sizes, only for the site's own tools.
- One eye, very large, resting on the bottom edge of the home cover.

## Colors
Directory yellow and printer's ink on white, with warm greys for the small print.

### Primary
- **Directory Yellow** (yellow): the cover, the navigation bar, row hover, text selection, text on ink.
- **Yellow Deep** (yellow-deep): hover on yellow surfaces.
- **Ink** (ink): text on yellow, the footer, the thumb index, the active tab, solid buttons on the cover.
- **Ink Hover** (ink-hover): hover on solid ink buttons and thumb index letters.

### Neutral
- **Paper** (paper): the listing pages and fields.
- **Paper Shade** (paper-shade): outline button hover, code and quotes in long text.
- **Blank** (blank): loading rows, photo placeholders, map areas without data.
- **Hairline** (hairline): quiet dividers inside a block.
- **Pencil** (pencil): input borders of primitives, the swatch of a party with no colour.
- **Small Print** (small-print): notes, sources and help text.

Section rules and field borders use the darkest neutral, which equals ink in the light theme.

### Tertiary
- **Danger** (danger): the border of a rejected postcode, error text.
- **Map ramp** (map-few, yellow, map-many, map-most): the number of deputies per circle.

The dark theme has its own tokens (neutrals and map ramp invert; yellow, yellow-deep and ink stay). The site follows the device, and the footer has a choice between device, light and dark.

### Named Rules
**The Small Square Rule.** A party's colour appears only as a small square beside its written acronym. It never fills a row, a button, a bar or a heading, and its value comes from the data, not from these tokens. The Parlamento page still reads a fixed list in the code, because its data is a snapshot of the XVI legislature.

**The No Verdict Rule.** No colour says good or bad. Comparison bars are both ink. The map's single-hue ramp is the one place colour carries a quantity, and it carries a count of seats, explained in a legend.

## Typography
**Font:** Archivo variable (weight 100 to 900, width 62% to 125%), self-hosted in two Latin subsets, with Helvetica Neue and Arial behind it.

**Character:** One family in three widths. Wide shouts titles, slightly wide heads sections, narrow sets listings.

### Hierarchy
- **Display** (750, 114% wide, up to 6rem; `clamp(2.6rem, 11.5vw, 3.5rem)` on phones): the home title.
- **Page title** (750, 114% wide, 2.25rem then 3.75rem from 768px): every other cover.
- **Heading** (700, 108% wide, 1.25rem then 1.5rem): section titles.
- **Body** (400, 1rem, 1.5): prose, kept near 62 to 75 characters. Long-form pages use 1.0625rem at 1.65 and 70ch.
- **Listing** (80% wide, tabular figures, 1.125rem, names at 600): every row of names and numbers.
- **Label** (600, 0.875rem): form labels and counts. Notes and sources are 0.875rem at regular weight.

### Named Rules
**The One Typeface Rule.** Contrast comes from width and weight, never from a second family. The only exception is monospace for code inside long-form text.

## Layout
One measure for every page (76rem, centred, 1rem gutters, 2rem from 768px), so cover and listings share an edge. Every route is navigation, yellow cover, white column, black footer. The sticky header is 3.5rem.

Listings run in newspaper columns: two or three for circles, two for deputies, with a 2.5rem column gap. Rows are at least 2.5rem to 2.75rem tall. The home tools sit in a six-column grid of boxes spanning 2, 3 or 4 columns. The deputy record splits 7 to 4 from 1024px.

On phones, columns stack, party and circle figures wrap into three labelled cells, guide words keep the first name only, and dot leaders are hidden in the deputy list and deputy cards (below 640px) and in party and circle rows with figures (below 768px). The home circle list and the record figures keep theirs.

### Named Rules
**The Equal Line Rule.** Every party, circle and deputy gets a row of the same size and weight. Boxes of mixed sizes belong to the site's own tools and never to a person or a party.

**The Stated Order Rule.** Every list says how it is ordered. The default is alphabetical; parties go by number of deputies, then by name. Readers may sort the full list by a figure, but no position number, medal or highlight is ever added.

## Elevation & Depth
Flat. There are no shadows. Depth comes from field against field (yellow, white, ink), from 2px black rules, and from sticky letter headers and navigation that cover what scrolls under them.

### Named Rules
**The Printed Page Rule.** Nothing floats. A dropdown or a notice gets a 2px border, not a shadow.

## Shapes
Square corners everywhere (radius 0). The loading spinners are the only round form in the interface chrome. Borders are 2px for sections, fields, outline buttons and boxes; 1px hairlines divide inside a block; the home cover closes with a 10px ink rule (14px from 768px).

The mark is one eye looking down, with a flat lower lid that rests on an edge. At small sizes on dark ground it sits on a yellow tile.

## Components
### Buttons
Solid and blunt: a black block with a 650 weight label, at least 2.75rem tall. On yellow the label turns yellow and hover lightens to ink-hover. On paper the label is white. The outline version takes a 2px border in the text colour and hovers to paper-shade, or yellow-deep on yellow. Disabled solid buttons turn blank with small-print text.

### Fields
2px border, white ground, 2.75rem tall. The postcode field is the main action of the site: 3.5rem tall, 1.25rem figures, joined to an ink "Ver" button. An error turns its border to danger and states the problem in words below.

### Filter choices
Bordered narrow-type toggles. Pressed is ink with paper text; hover is yellow.

### Navigation
On yellow. The active section is a full-height ink tab with yellow text, like a thumb index; hover is yellow-deep. On phones the menu is a full yellow sheet of large ruled entries. Each section lists its pages indented under it.

Under the cover, a section with more than one page shows its pages as a row of links (`SectionTabs`): the current one is ink with paper text, the row ends in a 2px ink rule, and it wraps rather than scrolls. They are links to pages, not ARIA tabs. Sections, pages and their names live in `src/components/layout/siteMap.ts` and nowhere else.

### Boxes
The boxed notices of the directory: one 2px ink frame around a grid, fills of yellow, ink or paper, title at the top in a size that matches the box, one sentence at the bottom. Hover underlines the title. No photos, no icons.

### Listing rows
The signature line: name in semibold narrow, detail small, dot leader, figure aligned right in tabular figures. The whole row is a link and turns yellow on hover. The leader is drawn as a background, so screen readers never hear it. Constituency and party lists add a small portrait.

### Letter index
Each letter block has a sticky header with a large wide letter, guide words (first and last name) and column captions. The thumb index is an ink column at the page edge; the current letter is a yellow tab.

### Party mark
A square the size of 0.62em with a faint outline, then the acronym.

### Figures and sources
A figure states what it counts and names its source beside it; the source is a link to parlamento.pt: to the exact record on a deputy's page whenever there is an address, to the open data page under a listing. Missing values read "sem dados".

### Focus
A 3px outline offset by 2px: ink on paper and yellow, yellow on ink.

## Do's and Don'ts
### Do:
- **Do** let yellow own a whole region, edge to edge.
- **Do** set names and numbers in the narrow listing voice.
- **Do** give every figure its source link and its scope.
- **Do** write "sem dados" when a value is missing.
- **Do** say in words what colour or position shows.

### Don't:
- **Don't** use a party's colour as interface colour.
- **Don't** colour, resize or number rows by their value.
- **Don't** use red and green for votes, results or attendance.
- **Don't** show a zero for something unknown.
- **Don't** round corners or add shadows.
- **Don't** add a second typeface or load one from a third party.
