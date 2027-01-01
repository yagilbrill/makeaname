# Deployment

Three isolated environments:

| Environment | App | Database | Data |
|---|---|---|---|
| Local | `next dev` | Supabase CLI (Docker) | fictional seed (`supabase/seed.sql`) |
| POC | two Cloudflare Workers (free plan) | hosted Supabase project (free plan) | made-up players only |
| Preview | Vercel preview (per PR) | **non-production** Supabase project (or a Supabase branch per PR) | test data only |
| Production | Vercel production | dedicated production Supabase project | real data, backups on |

**Rules:** never run `seed.sql` or `supabase db reset` against production; never put production
credentials in local or preview environments.

## POC on Cloudflare and Supabase (current)

| Portal | Worker | Address |
|---|---|---|
| Coach | `makeaname-coach` | https://makeaname-coach.yagil-brill.workers.dev |
| Player | `makeaname-player` | https://makeaname-player.yagil-brill.workers.dev |

Configuration is in `wrangler.jsonc` and `open-next.config.ts`. Published by hand, not by GitHub Actions.
Wrangler needs Node 22.19 or newer.

1. **Use a clean copy of the repository with no `.env*` files** (run `npm ci` there). The adapter copies
   `.env` files into the Worker, so building next to `.env.local` would upload local secrets.
2. For each portal, set the build-time values. They are fixed at build time, so each portal needs its own build:
   `NEXT_PUBLIC_APP_PORTAL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_ENABLE_DEMO_LOGIN=false`.
3. `npx opennextjs-cloudflare build --env coach`, then `npx opennextjs-cloudflare deploy --env coach` (same for `player`).
4. First time only: `npx wrangler secret put SUPABASE_SECRET_KEY --env coach` (same for `player`).
   `COACH_SIGNUP_CODE` is not set, so coach sign-up is disabled.
5. Database changes: `npx supabase link`, then `npx supabase db push --remote --dry-run`, then without `--dry-run`.

Notes:
- The demo data came from `seed.sql` with the shared password and the invitation code replaced. Never run the
  file unchanged on a hosted project: both values are public in this repository.
- The free Workers plan allows 10 ms of CPU per request and a 3 MB compressed Worker (ours is 1.8 MB). Pages can
  exceed the CPU allowance; if visitors see error 1102, the paid plan is needed.
- OpenNext marks support for Next.js `proxy.ts` as experimental. Vercel (below) remains the fallback.
- Free Supabase projects pause after about a week without use.
- `CLIENT_IP_HEADER=cf-connecting-ip` makes sign-in limits use the address Cloudflare verifies.

## Deployment ownership

GitHub Actions owns every deployment:

- `ci.yml` — every PR and push to `main`.
- `deploy-preview.yml` — runs on `workflow_run` after **CI succeeds for a PR**; deploys a Vercel
  preview and comments the URL.
- `deploy-production.yml` — runs after **CI succeeds on `main`** (or manually); protected
  `production` environment; migrations → build → deploy → smoke tests.
- `deploy-landing.yml` — static `landing/` to GitHub Pages.

Vercel's Git integration is disabled via `vercel.json` (`"git": {"deploymentEnabled": false}`), so
the same commit is never deployed twice.

---

## 1. GitHub repository

1. Create the repository (private) and push `main`.
2. **Branch protection** (Settings → Branches → Add rule for `main`):
   - Require a pull request before merging.
   - Require status checks to pass: **`Lint, types, unit tests, database tests, build, E2E`**.
   - Require branches to be up to date before merging.
   - Do not allow force pushes / deletions.
3. **Environments** (Settings → Environments):
   - `preview` — no reviewers.
   - `production` — add *required reviewers* (deployment approval) and restrict to `main`.
   - `github-pages` — created automatically when Pages is enabled.

## 2. Supabase projects

Create two Supabase projects (region close to Israel, e.g. `eu-central-1`):
`makeaname-staging` (preview) and `makeaname-prod` (production).

For each project:

1. **Auth → URL configuration**: Site URL = the app URL; add redirect URL
   `https://<domain>/auth/callback` (and `https://*-<team>.vercel.app/auth/callback` for previews on staging).
2. **Auth → Providers → Email**: disable “Allow new users to sign up” (accounts are provisioned by
   the server), minimum password length 8.
3. **Auth → SMTP**: configure a real SMTP provider for production emails (password reset).
4. **Database → Extensions**: `pg_cron`, `btree_gist`, `pgcrypto` are created by the migrations.
5. **Backups**: enable daily backups (and Point-in-Time Recovery for production when available).
6. Apply migrations (production is handled by the workflow; staging once manually):
   ```bash
   npx supabase link --project-ref <staging-ref>
   npx supabase db push
   ```
7. **Create the first coach** — open `/auth/coach-signup` with `COACH_SIGNUP_CODE` set, then
   unset the code to close sign-up.

**Supabase Branching (recommended for previews):** enable the Supabase GitHub integration on the
staging project. Each PR then gets an isolated database branch with migrations applied
automatically, and the Vercel integration injects that branch's keys into the preview deployment.
Without branching, previews share the staging project.

## 3. Vercel

1. Import the GitHub repository in Vercel (framework: Next.js). Because `vercel.json` disables Git
   deployments, Vercel only builds what the workflows send it.
2. **Environment variables** (Project → Settings → Environment Variables):

   | Variable | Preview (staging) | Production |
   |---|---|---|
   | `NEXT_PUBLIC_APP_URL` | preview domain | production domain |
   | `NEXT_PUBLIC_APP_NAME` | `MakeAName` | `MakeAName` |
   | `NEXT_PUBLIC_SUPABASE_URL` | staging URL | prod URL |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | staging publishable key | prod publishable key |
   | `SUPABASE_SECRET_KEY` | staging secret key | prod secret key |
   | `COACH_SIGNUP_CODE` | optional | set only while onboarding a coach |
   | `CRON_SECRET` | random | random |
   | `NEXT_PUBLIC_ENABLE_DEMO_LOGIN` | **unset** | **unset** (ignored in production builds anyway) |

3. Create a Vercel access token (Account → Tokens) and note the Org ID and Project ID
   (`npx vercel link` writes them to `.vercel/project.json`).

## 4. GitHub Actions secrets

Settings → Secrets and variables → Actions:

| Secret | Used by |
|---|---|
| `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | preview + production deploy |
| `SUPABASE_ACCESS_TOKEN` | production migrations (`supabase link`) — personal access token |
| `SUPABASE_PROJECT_REF` | production project ref |
| `SUPABASE_DB_PASSWORD` | production database password |

Set the repository **variable** `DEPLOY_ENABLED=true` once these secrets exist — until then the preview and production deploy jobs are skipped (CI still runs).

Store the production secrets on the **`production` environment** (not repository-wide) so only the
approved production job can read them. Repository variable `APP_URL` is used by the landing page.

## 5. GitHub Pages (optional landing page)

Settings → Pages → Source: **GitHub Actions**. Set repository variable `APP_URL` to the production
app URL. Pushing changes under `landing/` deploys it. Only static files are published; no
authenticated functionality runs on Pages.

## 6. Grow payments (Phase 6)

The payment integration is not active yet. Planned activation steps:

1. Obtain Grow (formerly Meshulam) API credentials and the official API/webhook documentation for
   your account.
2. Set `GROW_*` variables in Vercel (names to be confirmed against Grow's current docs).
3. Configure the webhook URL `https://<domain>/api/webhooks/grow` in Grow.
4. The webhook handler must verify authenticity per Grow's documentation, then call
   `mark_payment_paid` / `mark_payment_failed` with the service role. Browser redirect parameters are
   never trusted.

Until then, packages are paid manually (cash, Bit, transfer) and confirmed by the coach.

## 7. Google Calendar (Phase 6)

Create an OAuth client in Google Cloud Console (Calendar API enabled), set the authorized redirect URI
to `https://<domain>/api/integrations/google/callback`, and set `GOOGLE_CLIENT_ID`,
`GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`. The app works fully without it.

---

## Rolling back a failed deployment

- **App:** Vercel dashboard → Deployments → pick the last good production deployment →
  *Promote to Production* (or `npx vercel rollback <deployment-url> --token=…`). This is instant
  and does not touch the database.
- Then revert the offending commit on `main` via a PR so the next deploy does not reintroduce it.

## Recovering from a failed database migration

Migrations must be **backward compatible** (expand → migrate → contract): add new columns/tables
first, deploy code that uses them, and drop old structures in a later release. This keeps the
previous app version working while a migration is applied, and makes app rollbacks safe.

If `supabase db push` fails:

1. Each migration runs in a transaction; a failing migration is rolled back and not recorded.
   Check the job log for the failing statement.
2. Fix it with a **new** migration (never edit an applied migration), test locally with
   `npx supabase db reset` and `npm run test:db`, and merge.
3. If a migration applied but caused a problem, write a forward-fix migration. For data loss,
   restore from the Supabase backup / PITR into a new project or to a point in time.
4. Inspect migration state with `npx supabase migration list` and, only if the history is out of
   sync, repair it with `npx supabase migration repair --status applied|reverted <version>`.

## Monitoring

- Vercel: Runtime Logs, Observability, deployment status checks.
- Supabase: Logs Explorer (API, Postgres, Auth), Advisors (security/performance), `cron.job_run_details`
  for scheduled job runs.
- `/api/health` is used by smoke tests and can be used by an uptime monitor.
