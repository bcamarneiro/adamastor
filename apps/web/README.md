# Debaixo d'olho: web app

The site at [adamastor-prod.vercel.app](https://adamastor-prod.vercel.app). It only reads: the data comes from the Supabase database that [`apps/watcher`](../watcher) fills. The [main README](../../README.md) explains the project.

Built with React 19, TypeScript, Vite, Tailwind CSS 4 and React Query.

## Run it

From the root of the repository:

```bash
bun install
npx supabase start   # local database
bun dev              # http://localhost:3000
```

[ENV_SETUP.md](ENV_SETUP.md) lists the environment variables.

## Check it

From `apps/web`:

```bash
bun run test         # unit tests
bun run e2e          # Playwright, against a running site
bun run lint
bun run build        # type check and production build
```

## Find your way

| Folder | What it holds |
|---|---|
| `src/pages` | One folder per route |
| `src/components` | Shared components |
| `src/services` | Data access, one folder per subject |
| `src/styles/index.css` | Design tokens and the few global styles |
| `e2e` | Playwright tests, including data contracts with the database |

Before changing the interface, read [PRODUCT.md](PRODUCT.md) and [DESIGN.md](DESIGN.md).

## Neutrality

This project is independent and not affiliated with any political party. Some contributors may have political affiliations; the project endorses no party or ideology.

Code: [MIT](../../LICENSE). The parliamentary data comes from the Assembleia da República and is not covered by the license.
