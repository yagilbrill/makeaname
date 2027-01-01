# Implementation status

_Last updated: 2027-01-01 — Phases 1 to 4 complete except small items listed below, new visual design, separate coach and player addresses._

Product name: **MakeAName** (configurable — `NEXT_PUBLIC_APP_NAME` default + per-coach branding in settings).
Language: Hebrew (RTL) by default, English (LTR) switchable per user.

## Completed

### Phase 1 — Foundation ✅
- Next.js 16 (App Router) + React 19 + TypeScript (strict) + Tailwind CSS 4, single repository.
- Design system: reusable RTL/LTR-safe components
  (Button, Card, Badge, Avatar, KPI card, progress bar/ring, form controls, empty state, logo).
- i18n: Hebrew + English dictionaries with identical keys (type- and test-enforced), cookie +
  profile-persisted language switch, `<html lang dir>` server-side, Israeli formatting
  (₪, DD.MM.YYYY, Asia/Jerusalem, Sunday-first weeks).
- Supabase: 5 SQL migrations — complete normalized schema for **all phases**, RLS on every table,
  private storage buckets + policies, transactional business functions, pg_cron maintenance job.
- Authentication: login, forgot password, reset password (email link via `/auth/callback`),
  player invitation activation (hashed, expiring, single-use tokens), coach sign-up gated by a
  server-side code. Roles only from `app_metadata`; public self-sign-up disabled.
- Route protection in `src/proxy.ts` + server-side `requireCoach/requirePlayer` + RLS.
- Coach portal shell (sidebar / mobile drawer) and player portal shell (mobile bottom nav / desktop top nav).
- Demo seed: 1 coach, 16 Hebrew-named players, packages (active, low balance, expired, pending
  payment, none), ~80 past/upcoming/canceled sessions, summaries, topics, programs, content,
  notifications, waiting list, invitation. Development-only quick sign-in.
- GitHub Actions: `ci.yml`, `deploy-preview.yml`, `deploy-production.yml`, `deploy-landing.yml`;
  `vercel.json` disables Vercel Git deploys (Actions owns deployment).
- Static landing page (`landing/`) for GitHub Pages.

### Delivered early (beyond Phase 1)
- **Coach dashboard** with real data: 6 KPI cards (with period comparison / capacity toward 30
  players), today's timeline with *mark completed* / *cancel* actions, action center (no credits,
  expiring/expired, unpaid/failed payments, sessions without plan or summary, recent cancellations,
  late-cancel requests, inactive players).
- **Players list**: cards + table views, search (name/phone/email), 6 filters.
- **Player home**: greeting, package card (progress ring, warnings, eligibility explanation),
  next session with countdown, preparation and policy-aware cancellation, program/topics/feedback,
  recommended content, notifications.
- **Notification center** (both portals), read/unread, mark all read, rendered in reader's language.
- **Coach settings**: branding (business name, tagline, contact, default language), training rules
  (durations, cancellation window + late policy, notice, advance booking, daily max, thresholds).
- **Player profile**: details, phone and promo / last-minute opt-ins, language.
- **Database functions** (tested): booking with availability + package validation and per-coach
  locking, overlap exclusion constraint, idempotent booking, cancellation policy
  (free / deduct / approval), rescheduling, completion / no-show / audited reopen, package
  assignment, manual payment confirmation, webhook-safe payment activation, credit adjustment
  (mandatory reason), extension, freeze, cancel, content progress, maintenance (expiry).

### Phase 2 — Core management ✅
- Add and edit players (details, football, parent or guardian), archive, private coach notes.
- Invitation links: single use, 7 days, replace the previous link, shown once. They are copied and sent by
  the coach; the app does not send email yet.
- Player page with details, packages, sessions and payments. Program, feedback and content sections
  arrive with Phase 4.
- Packages for sale: create, edit, stop and resume offering. Sold packages keep their own terms.
- Assign a package (paid or awaiting payment), confirm manual payments, adjust balance, extend, freeze,
  cancel, and a per-package history.
- Payments list with status filter.

### Phase 3 — Booking and calendar ✅ (waiting list still to come)
- Coach week calendar: book for a player, move, cancel, complete, no-show, approve late cancellations,
  session plan.
- Working hours, time off, extra hours and locations. Time off shows how many sessions are already booked then.
- Player calendar: book up to 90 days ahead by default (changed in Settings), move and cancel within the coach's rules; only times the package covers are offered.

### Phase 4 — Training content ✅ (recurring-topic analysis still to come)
- One active program per player with goals, home recommendations, progress and target date.
- Learning topics: a shared list, and status, priority and feedback per player.
- Session summaries: saved as a draft or shared with the player; private notes stay with the coach.
- Content library: links, YouTube videos played in the app, uploaded files (PDF, image, video up to 50 MB)
  and text. Shared with everyone or chosen players. Files open through links that expire after an hour.
- Player screens: my program, and a library that records what was opened and finished.

### Phase 5 — Automation ✅ (promotions still to come)
- Every 15 minutes the database sends in-app reminders: upcoming session, few sessions left to book,
  package about to expire. Each is sent once; players can switch them off in their profile.
- Waiting list: players choose days and hours. When a session is canceled or moved, players it suits are
  told, only if the time can be booked and their package covers it. Booking a suitable time ends the wait.
- Coach waiting-list screen with matching free times that open the booking form already filled in.

### Phase 7 — Analytics ✅ (production work still to come)
- Income, sessions held and attendance by month over 3, 6 or 12 months, with the same figures as a table.
- Player activity: sessions held, cancellations, no-shows and last session per player.
- CSV export of payments and sessions that opens in Excel with Hebrew intact.
- Coach calendar has a month view beside the week view.

### Design and portals
- New look across every screen; see `DESIGN.md`.
- `npm run dev:portals` serves the coach on 3001 and the player on 3002 with separate sign-ins.

### Online POC ✅
- Coach and player portals on Cloudflare Workers, database on a hosted Supabase project, made-up data only
  (see `docs/deployment.md`).
- Checked online: sign-in on both portals, 220 page loads without an error, no anonymous access to data,
  sign-up closed. Booking and other changes were not exercised online.
- Calendars reuse date formatters; the month view needs about a tenth of the processing it did.

## Remaining (by roadmap phase)

| Phase | Remaining work |
|---|---|
| 4 – Player development | Recurring-topic analysis |
| 5 – Automation | Last-minute promotions sent by the coach; waiting-list messages when the coach adds extra hours |
| 6 – Integrations | **Grow** hosted checkout + verified webhook (`/api/webhooks/grow`) → `mark_payment_paid`, Google Calendar OAuth/sync, email/web push channels |
| 7 – Production | Data export/deletion for a player, monitoring, production rollout |

Navigation items for unbuilt screens are shown **disabled with a “בקרוב / Soon” label** — there are
no dead links or buttons that silently do nothing. Players who cannot book see the reason
instead of the *book session* button. Online renewal arrives with Phase 6.

## Known limitations

- Online payment is not active: packages are paid manually and confirmed by the coach.
  `request_package_purchase` and the service-role webhook functions exist; the Grow client and
  webhook verification will be written against Grow's official documentation (no invented endpoints).
- Auth rate limiting in the app is per server instance (in-memory); Supabase Auth's own limits are
  the backstop. A shared store (e.g. Upstash) can be added if needed.
- The dashboard's "today" timeline is empty on days without availability (e.g. Saturday in the seed).
- Player profile images / logo upload UI is not built yet (buckets and policies exist).

## Required credentials (for later phases / production)

| Service | Variables | Status |
|---|---|---|
| Supabase (staging + production) | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | needed for preview/production |
| Vercel | `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` (GitHub secrets) | needed for deploy workflows |
| Supabase CLI (prod migrations) | `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD` | needed for production workflow |
| Grow | `GROW_*` (confirm names with Grow docs) + webhook secret | Phase 6 |
| Google Calendar | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Phase 6 |
| SMTP provider | configured in Supabase Auth | production emails |

## Test results (local, 2027-01-01)

| Suite | Result |
|---|---|
| Unit (Vitest) | ✅ 85 / 85 passed — analytics, CSV safety, month view, waiting list, training content, credits, eligibility, expiry, cancellation policy, renewal, formatting/time zones, i18n parity, invitations, validation, rate limit, notifications |
| Database (pgTAP, `supabase test db`) | ✅ 85 / 85 passed — automation, RLS isolation (player/coach/anon/second coach), booking conflicts & overlap, idempotency, eligibility (expired/pending/no package), free & late cancellation, completion without double deduction, guard triggers, payments & duplicate webhooks |
| Type check (`tsc`) | ✅ |
| Lint (ESLint) | ✅ |
| Build (`next build`) | ✅ 21 routes, Turbopack production build |
| E2E (Playwright, against `next start` + local Supabase) | ✅ 28 / 28 passed — analytics, export, month view, waiting list, sharing a file with one player, private notes, booking, moving and canceling, time off, coach booking, RTL default + English switch, auth redirects, wrong password, invalid invitation, role separation, coach dashboard, players search/filter/table, branding rename, player home (desktop + mobile), expired-package explanation, profile save |

## Next steps

1. Finish the POC with manual payments. Grow comes after it (decided 2027-01-01).
2. Connect Vercel + Supabase staging/production and add the GitHub secrets listed above.
