<div align="center">

<img src="apps/web/public/debaixo-dolho-logo.svg" alt="" width="96" />

# Debaixo d'olho

**The Portuguese Parliament as a phone book: look someone up, read the figures, check the source.**

[**Open the site**](https://debaixo-dolho.vercel.app) · [How it works](#how-it-works) · [Engineering notes](#engineering-notes) · [Run it locally](#run-it-locally)

[![CI](https://github.com/bcamarneiro/debaixo-dolho/actions/workflows/ci.yml/badge.svg)](https://github.com/bcamarneiro/debaixo-dolho/actions/workflows/ci.yml)
[![Data sync](https://github.com/bcamarneiro/debaixo-dolho/actions/workflows/sync-data.yml/badge.svg)](https://github.com/bcamarneiro/debaixo-dolho/actions/workflows/sync-data.yml)

</div>

![Home page: a yellow cover with a large eye, a postal code field, and the electoral circles in alphabetical order](docs/images/home.png)

Parliament publishes its data, but as large JSON files and web pages that are hard to follow. *Debaixo d'olho* ("under watch") collects it every day and answers the questions people actually have. The interface is in Portuguese. The project was called Adamastor until December 2026.

## What you can do

- **Find who represents you.** Type a postal code, or pick a district on the map, and see the members it elected.
- **Look anyone up.** All sitting members on one page, A to Z, with attendance and initiatives.
- **See how parties voted.** Browse and filter recent votes, each linked to the official record.
- **Come back to what is new.** The front page shows the votes added since your last visit, and counts them for the topics you follow. No account: it all stays in the browser.
- **Read a member's record.** Attendance, initiatives and biography in one page.
- **Compare** parties and districts side by side.
- **Search initiatives** and follow each one to parlamento.pt.

| The full list, A to Z | How each party voted |
|---|---|
| ![List of members in alphabetical order, in two columns, with attendance and initiatives](docs/images/list.png) | ![Recent votes, with how each party voted and a link to the official record](docs/images/votes.png) |

## Design

The site is set like a telephone directory: yellow covers, white listing pages, a thumb index and one typeface in three widths. The form follows a rule of the project: it helps you find someone and never says who is best.

- **Every member, party and district gets the same line.** No medals, positions or highlights, and every list says how it is ordered.
- **No colour says good or bad.** A party's colour is only a small square next to its name.
- **Figures carry their source.** What is missing reads "sem dados" (no data), never zero.

[PRODUCT.md](apps/web/PRODUCT.md) covers who it is for and [DESIGN.md](apps/web/DESIGN.md) the design system.

## How it works

```mermaid
flowchart LR
  P["Parliament<br/>open data + web pages"] --> W["Watcher<br/>fetch, validate, transform"]
  W --> B[("Backblaze B2<br/>raw snapshots")]
  W --> D[("Supabase<br/>PostgreSQL")]
  D --> S["Web app<br/>React on Vercel"]
```

A GitHub Actions job runs the watcher once a day. It downloads four datasets, checks them against JSON schemas, keeps the raw files, and updates the database. The web app only reads.

| Part | Where | Built with |
|------|-------|------------|
| Web app | [`apps/web`](apps/web) | React 19, TypeScript, Vite, Tailwind CSS 4, React Query |
| Data pipeline | [`apps/watcher`](apps/watcher) | Bun, TypeScript, JSON Schema |
| Database | [`supabase`](supabase) | PostgreSQL: SQL migrations, views and functions |
| Shared types | [`packages/shared`](packages/shared) | TypeScript |

[ARCHITECTURE.md](ARCHITECTURE.md) has the details.

## Engineering notes

The hard part is trusting a source you don't control.

- **Bad input is refused before anything is written.** Parliament has served an initiatives file with 344 of 2,508 records. Counts are recomputed from that file, so it would have quietly lowered everyone's numbers. The sync now [stops when the list is suspiciously short](apps/watcher/src/transform/snapshot-guard.ts).
- **Several IDs for one person.** The same member has different identifiers in photos, initiatives and attendance pages. The pipeline maps between them.
- **Scraping where there is no API.** Attendance and biographies only exist as HTML, so they have [their own scrapers](apps/watcher/src/scrapers) with tested parsers.
- **Tests check the data as well as the screens.** On every pull request, CI runs unit tests, then Playwright against a real local Supabase, including [data-contract tests](apps/web/e2e/data-contracts) between the database and the interface.

## What the numbers don't say

The project measures recorded activity. It takes no political position and endorses no party.

- **Speeches are only shown per party.** Parliament only publishes debate totals per party; an equal share per member would be an estimate, so the site does not show one.
- **Votes are per party.** Individual votes are only public in roll-call votes.
- **Committee and constituency work is not counted.**
- **Two pages are one legislature behind.** Parlamento and Iniciativas still show the XVI legislature, and say so on the page.
- **There is no overall grade and no ranking, on purpose.** Until December 2026 the site showed an A–F grade and a ranking. They were removed because the average behind them included people who were not sitting members and because speeches were estimates. Each figure is now shown on its own, with its source.

The full method is on the [methodology page](https://debaixo-dolho.vercel.app/metodologia) (in Portuguese).

## Run it locally

You need [Bun](https://bun.sh) and [Docker](https://docker.com).

```bash
git clone https://github.com/bcamarneiro/debaixo-dolho.git
cd debaixo-dolho
bun install
npx supabase start   # local database
bun dev              # http://localhost:3000
```

The database starts without parliamentary data. [CONTRIBUTING.md](CONTRIBUTING.md#run-the-full-pipeline-locally) explains how to load it.

## Contributing

Bug reports and suggestions are welcome in [Issues](https://github.com/bcamarneiro/debaixo-dolho/issues) and [Discussions](https://github.com/bcamarneiro/debaixo-dolho/discussions), in Portuguese or English. For code, start with [CONTRIBUTING.md](CONTRIBUTING.md), and [AGENTS.md](AGENTS.md) if you work with a coding agent; [TESTING.md](TESTING.md) covers testing without writing any.

## Data and license

Data: [Assembleia da República, open data](https://www.parlamento.pt/Cidadania/Paginas/DadosAbertos.aspx) and parlamento.pt.

Code: [MIT](LICENSE).
