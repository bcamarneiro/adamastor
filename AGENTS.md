# Debaixo d'olho (`adamastor`)

A public site that shows what each member of the Portuguese Parliament does, from official data. The interface is in European Portuguese; code, commits and documentation are in English. This file is for coding agents; people should start with [CONTRIBUTING.md](CONTRIBUTING.md).

## Rules that outrank the task

These protect the site's credibility. If a request conflicts with one, say so before writing code.

1. **No grade, score, ranking or winner.** The database still computes `work_score`, `grade` and rank columns in `deputy_stats`, and the `rankings` view still exists. The web app must not show them, and its lists must not request them. Tests enforce this; never loosen them.
2. **No party is favoured.** A party's colour identifies it and nothing else. Voting against is not bad and voting in favour is not good, so do not use red and green for positions, results or attendance. Give every party and member the same space, and state the order of each list.
3. **Every number has a source and a scope.** Say what it counts and for which legislature, and link to the official record. If a value is missing, write "sem dados"; never show zero for unknown.
4. **Do not infer individual votes or speeches.** Parliament publishes votes per parliamentary group and debate totals per party. An equal share per member would be an estimate, and the site does not show estimates.
5. **Attendance is plenary only.** Say so next to the figure.

## Layout

| Path | What it is |
|------|------------|
| `apps/web` | React 19, Vite, Tailwind 4, React Query. Only reads the database |
| `apps/watcher` | Bun pipeline: fetch, validate, transform, store. Runs daily in GitHub Actions |
| `packages/shared` | Types and the current legislature, used by both apps |
| `supabase/migrations` | Schema, views and functions |

[ARCHITECTURE.md](ARCHITECTURE.md) explains the data flow and why one member has several IDs.

## Commands

Run from the repository root.

```bash
bun install
bun lint                     # Biome; bun lint:fix to fix
bun typecheck
bun --filter watcher test    # bun:test
bun --filter web test        # Vitest
bun --filter web build       # also type-checks the web app
```

- `bun typecheck` does not check `apps/web`, whose `tsconfig.json` only holds references. Use the build, or `cd apps/web && bunx tsc --noEmit -p tsconfig.app.json`.
- End-to-end tests are in `apps/web/e2e`. They need a local Supabase loaded with `supabase/seed-e2e.sql`; CI runs them on every pull request. See [e2e/README.md](apps/web/e2e/README.md).

## Web app

- Read [PRODUCT.md](apps/web/PRODUCT.md) before changing what the interface says, and [DESIGN.md](apps/web/DESIGN.md) before changing how it looks.
- Fetch through a React Query hook in `src/services/<feature>/`, not inside a component.
- Use the colour and type tokens in `src/styles/index.css`. Do not hard-code colours. A party's own colour comes from the database.
- Address the reader as "tu". Write whole words, not internal terms.
- Pages must work at 390 px, by keyboard, and to WCAG 2.2 AA.
- Unit tests sit next to the source (`*.test.tsx`). Tests find elements by role, text and `data-testid`; keep those when you change markup.

## Data and database

- Never edit an existing migration; add one named `YYYYMMDDHHMMSS_description.sql`.
- **The production database is shared with another app.** Do not run `supabase db push` against it. The owner applies one migration at a time with the `db-migrate.yml` workflow and its `file` input.
- Do not weaken `apps/watcher/src/transform/snapshot-guard.ts`: it stops the sync when Parliament serves a truncated file.
- `district-data.ts` and `district-postal-prefixes.ts` map postal codes to districts. A mistake shows people the wrong members, so change them only with a test.

## Pull requests

- Branch from `main` and open the pull request against `main`. Merging deploys to production.
- Fill in the pull request template. One change per pull request.
- Fix the cause of a failing check or hook; do not skip it.
- Never commit secrets, `.env` files or data snapshots.

<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": false` in the root `turbo.json` or `turbo.jsonc` to opt out; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->
