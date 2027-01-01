# MakeAName

**Train. Develop. Perform.** — a soccer coaching management platform for private coaches and their players.

The coach manages exceptions; routine work (booking, package balances, renewals, reminders) is automated.
Hebrew (RTL) by default, switchable to English (LTR) per user. Israeli formatting (₪, DD.MM.YYYY,
Asia/Jerusalem, Sunday-first weeks).

> The product name is configurable: `NEXT_PUBLIC_APP_NAME` sets the default, and each coach can rename
> their business in **הגדרות → מיתוג העסק**. The name is shown across both portals.

| Layer | Technology |
|---|---|
| App | Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 |
| Backend | Next.js server actions / route handlers + Supabase |
| Data | Supabase PostgreSQL, Row Level Security, transactional SQL functions, pg_cron |
| Auth / files | Supabase Auth · Supabase Storage (private buckets, signed URLs) |
| Tests | Vitest (unit) · pgTAP via `supabase test db` (database) · Playwright (E2E) |
| Delivery | GitHub Actions → Vercel (app) · GitHub Pages (optional static landing page) |

See [`docs/architecture.md`](docs/architecture.md), [`docs/database.md`](docs/database.md),
[`docs/deployment.md`](docs/deployment.md) and [`docs/implementation-status.md`](docs/implementation-status.md).

---

## Local development

### Prerequisites

- Node.js **22 LTS** (`.nvmrc`)
- Docker Desktop (running) — for the local Supabase stack
- Git

The Supabase CLI is a dev dependency, so `npx supabase …` works without a global install.

### 1. Clone and install

```bash
git clone https://github.com/<your-account>/makeaname.git
cd makeaname
npm ci
```

### 2. Start Supabase locally

```bash
npx supabase start          # first run downloads the Docker images (several minutes)
```

`start` applies every migration in `supabase/migrations` and loads `supabase/seed.sql` (demo data).
It prints the local URLs and keys; you can print them again with `npx supabase status`.

> **Windows:** if the CLI cannot reach Docker, point it at Docker Desktop's engine:
> `$env:DOCKER_HOST="npipe:////./pipe/dockerDesktopLinuxEngine"` (PowerShell).

### 3. Configure environment variables

```bash
cp .env.example .env.local
```

Fill in from `npx supabase status`:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | API URL (`http://127.0.0.1:54321`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key (`sb_publishable_…`) |
| `SUPABASE_SECRET_KEY` | Secret key (`sb_secret_…`) — server only |
| `NEXT_PUBLIC_ENABLE_DEMO_LOGIN` | `true` locally to get one-click demo sign-in |
| `COACH_SIGNUP_CODE` | any value to enable `/auth/coach-signup` |

### 4. Run the app

```bash
npm run dev                 # both portals on http://localhost:3000
npm run dev:portals         # coach on http://localhost:3001, player on http://localhost:3002
```

With `dev:portals` each portal keeps its own session, so a coach and a player can be signed in at the
same time in one browser. It can run next to the single server on port 3000.

### Demo accounts (local seed only)

All demo passwords are `demo1234`. With `NEXT_PUBLIC_ENABLE_DEMO_LOGIN=true` the login page shows
quick sign-in buttons to switch between the coach and player experiences (never available in
production builds).

| Account | Shows |
|---|---|
| `coach@makeaname.dev` | coach portal: 16 players, today's sessions, action center |
| `player01@makeaname.dev` (עידו לוי) | active 12-session package, upcoming session, feedback |
| `player04@makeaname.dev` (יונתן פרץ) | low balance (1 session left) |
| `player06@makeaname.dev` (דניאל אברהם) | expired package — booking blocked with explanation |
| `player12@makeaname.dev` (תומר חדד) | package awaiting payment |
| `player07@makeaname.dev` (עומר דהן) | no package |
| Invitation link | `http://localhost:3000/auth/activate?token=demo-invite-token` (player 16, אביב סעדה) |

Emails (password reset) are captured locally by Mailpit at <http://127.0.0.1:54324>.

### Database workflow

```bash
npx supabase migration new <name>   # create a migration in supabase/migrations
npx supabase db reset               # re-apply all migrations + seed (LOCAL ONLY)
npm run db:types                    # regenerate src/types/database.ts after schema changes
npm run db:lint                     # static checks for SQL functions
```

CI fails if `src/types/database.ts` is out of date with the migrations.

---

## Tests

```bash
npm test             # unit tests (Vitest)
npm run test:db      # database tests: RLS isolation, booking conflicts, credits, payments (pgTAP)
npm run test:e2e     # Playwright (starts `next dev` automatically; needs local Supabase + seed)
npm run lint && npm run typecheck
npm run build        # production build
```

Database tests live in `supabase/tests/database/*.test.sql` and run inside a transaction that is
rolled back, so they never change the seeded data.

---

## Deployment (summary)

Full instructions, including first-time setup of Vercel, Supabase production, GitHub secrets,
branch protection, Grow, Google Calendar, GitHub Pages, rollbacks and migration recovery are in
**[`docs/deployment.md`](docs/deployment.md)**.

- **Pull request** → `CI` (lint, types, unit, DB tests, build, E2E) → `Deploy preview` (Vercel
  preview against non-production Supabase, URL commented on the PR).
- **Merge to `main`** → `CI` → `Deploy production` (protected `production` environment:
  migrations via `supabase db push`, Vercel production deploy, smoke tests).
- **Landing page** (`landing/`) → GitHub Pages via `Deploy landing page`.

GitHub Actions is the only deployment mechanism; Vercel's Git auto-deploy is disabled in `vercel.json`
so a commit is never deployed twice.

## Security notes

- Authorization is enforced in the database (RLS + SECURITY DEFINER functions), re-checked on the
  server, and never relies on hiding UI.
- Roles come only from `app_metadata` (service-role writable); users cannot self-assign the coach role.
- Package balances, payment status and session status can only change through transactional SQL
  functions; direct `UPDATE`s by API roles are rejected by guard triggers.
- Private coach notes are stored in separate tables that players cannot read.
- No card data is ever stored. Secrets live only in environment variables / GitHub secrets.
