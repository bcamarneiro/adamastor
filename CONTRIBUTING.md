# Contributing to Debaixo d'olho

Thank you for your interest in improving transparency in Portuguese politics!

## Quick Start

### Prerequisites

- [Bun](https://bun.sh) v1.0+
- [Docker Desktop](https://docker.com)
- [Supabase CLI](https://supabase.com/docs/guides/cli) (`npm install -g supabase`)

### Setup

```bash
# Clone the repo
git clone https://github.com/bcamarneiro/debaixo-dolho.git
cd debaixo-dolho

# Install dependencies
bun install

# Start local database
npx supabase start

# Note the service role key from the output, then:
cd apps/watcher
SUPABASE_URL=http://127.0.0.1:54321 \
SUPABASE_SERVICE_ROLE_KEY=<your-key> \
bun run transform <snapshot-folder>  # e.g., 2025-12-25T21-12-45Z

# Start the web app
cd ../web
bun dev
```

Open http://localhost:3000

---

## Project Structure

```
debaixo-dolho/
├── apps/watcher/     # Data pipeline (TypeScript/Bun)
├── apps/web/         # Frontend (React/Vite)
├── packages/shared/  # Shared types
├── supabase/         # Database migrations
└── docs/             # Documentation
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for detailed explanation.

---

## Development Workflow

### Branching Strategy

```text
main (production, deployed by Vercel on every push)
    │
    └── feature/your-feature (your PR)
```

- **Branch from `main`** - there is one branch
- PRs merge to `main` and Vercel deploys it; migrations are applied by hand (see RELEASING.md)
- The data sync runs daily at 07:00 UTC from `main`

### 1. Create a branch

```bash
git checkout main
git pull origin main
git checkout -b feature/your-feature
# or
git checkout -b fix/issue-description
```

### 2. Make changes

- **Frontend**: Changes in `apps/web/` hot-reload automatically
- **Database**: Run `npx supabase db reset` after migration changes
- **Pipeline**: Re-run `bun run transform <snapshot>` after transform changes

### 3. Test your changes

```bash
# Lint
bun lint

# Type check
bun typecheck
bun --filter web build  # the web app is type-checked here

# Unit tests
bun --filter watcher test
bun --filter web test

# Manual testing
bun dev  # Check the UI
```

### 4. Submit a PR

- Write a clear description of what changed and why
- Link any related issues
- Ensure CI passes

---

## Code Style

We use [Biome](https://biomejs.dev/) for linting and formatting.

```bash
# Check
bun lint

# Fix automatically
bun --filter '*' lint:fix
```

### Conventions

- **TypeScript**: Strict mode enabled
- **Naming**: `camelCase` for variables, `PascalCase` for components/types
- **Files**: `kebab-case.ts` for utilities, `PascalCase.tsx` for components
- **Comments**: Only where logic isn't self-evident

---

## Common Tasks

### Add a new transform step

1. Create `apps/watcher/src/transform/your-step.ts`
2. Export main function: `export async function transformYourData(...)`
3. Import in `apps/watcher/src/transform/index.ts`
4. Add to pipeline sequence
5. Create migration if new tables needed

### Add a new web page

1. Create `apps/web/src/pages/YourPage/YourPage.tsx`
2. Add route in `apps/web/src/App.tsx`
3. Create data hook in `apps/web/src/services/yourFeature/`
4. List the page once in `apps/web/src/components/layout/siteMap.ts`: the menu, the section tabs, the footer and the landing page all read it

### Add a database migration

```bash
# Create migration file
touch supabase/migrations/$(date +%Y%m%d%H%M%S)_description.sql

# Edit the file with your SQL

# Apply
npx supabase db reset
```

### Run the full pipeline locally

```bash
cd apps/watcher

# 1. Fetch fresh data
bun run start  # Creates snapshot in snapshots/<timestamp>/

# 2. Transform to database
SUPABASE_URL=http://127.0.0.1:54321 \
SUPABASE_SERVICE_ROLE_KEY=<key> \
bun run transform <timestamp>
```

---

## Architecture Decisions

### Why Bun?
Fast startup, native TypeScript, good monorepo support.

### Why separate watcher and web?
- **watcher** runs on schedule (GitHub Actions) - no user interaction
- **web** serves users - needs to be fast and always available
- Decoupling allows independent deployment and testing

### Why Supabase?
Open-source PostgreSQL with great DX, real-time subscriptions, auto-generated API.

### Why scrapers for some data?
Parliament API doesn't expose per-deputy attendance or biography details. We scrape these from the public website.

---

## Testing

### Unit tests
```bash
bun --filter watcher test
bun --filter web test
```

### Manual testing checklist

Before submitting a PR:
- [ ] Landing page loads
- [ ] Postal code lookup works
- [ ] Deputy detail page displays correctly
- [ ] `/lista` loads and its filters work
- [ ] No console errors

---

## Using AI Assistance

Coding agents read [AGENTS.md](AGENTS.md): project rules, commands and what they must not touch. You are responsible for what you submit, so read the diff and run the tests before opening the pull request.

---

## Getting Help

- **Questions**: Open a [Discussion](https://github.com/bcamarneiro/debaixo-dolho/discussions)
- **Bugs**: Open an [Issue](https://github.com/bcamarneiro/debaixo-dolho/issues)
- **Security**: Email directly (don't open public issue)

---

## Political Neutrality

This project shows **recorded activity only** (attendance, initiatives, votes per parliamentary group), with no grade and no ranking. We do not:
- Endorse any political party
- Make ideological judgments
- Rate deputies on policy positions

The goal is **transparency**, not advocacy.

---

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
