# Architecture

## Overview

```mermaid
flowchart TD
    Coach[Coach — desktop-first] --> App
    Player[Player — mobile-first] --> App
    App[Next.js 16 app on Vercel] --> Auth[Supabase Auth]
    App --> DB[(Supabase PostgreSQL)]
    App --> Storage[Supabase Storage]
    DB --> RLS[Row Level Security]
    DB --> Fn[Transactional SQL functions]
    DB --> Cron[pg_cron maintenance]
    App -.Phase 6.-> Grow[Grow payments]
    App -.Phase 6.-> GCal[Google Calendar]
    GH[GitHub] --> CI[GitHub Actions] --> App
    GH --> Pages[GitHub Pages landing] --> App
```

One repository, one Next.js application with two portals (`/coach/*`, `/player/*`) that share a single
design system. Supabase is the only backend platform: no separate API server, ORM or auth provider.

## Request flow and authorization (defense in depth)

1. **`src/proxy.ts`** (Next 16's replacement for middleware) refreshes the Supabase session cookie
   on every request, redirects anonymous users to `/auth/login`, and keeps each role in its own portal.
   The role is read from `public.profiles`, never from user-editable metadata.
2. **Layouts / pages / server actions** call `requireCoach()` / `requirePlayer()`
   (`src/lib/auth/session.ts`) before loading data.
3. **The database** is the final authority. All app queries use the *user's* session (anon/publishable
   key + JWT), so Row Level Security applies to every read and write. The service-role client
   (`src/lib/supabase/admin.ts`) is used only for: coach provisioning, invitation acceptance,
   verified payment webhooks and scheduled jobs.

## Business logic placement

| Concern | Where | Why |
|---|---|---|
| Booking, cancellation, rescheduling, completion | `public.book_session`, `cancel_session`, … (SQL) | Atomic, concurrency-safe, single source of truth |
| Credit reservation / consumption / release | `private.settle_session_credit` | Idempotent via `training_sessions.credit_state` |
| Package activation after payment | `private.activate_package`, `confirm_manual_payment`, `mark_payment_paid` | Never activates twice; webhook-safe |
| Slot generation | `private.compute_slots` | Same code path for display and validation; DST-safe |
| Display rules (warnings, eligibility explanations, cancellation policy preview) | `src/lib/packages`, `src/lib/bookings` (TS, unit-tested) | Mirror the SQL rules for UI only |

Concurrency: `book_session` locks the coach row (`FOR UPDATE`) so simultaneous bookings serialize and
re-check availability against committed data; the `training_sessions_no_overlap` exclusion
constraint makes overlapping live sessions impossible even if application code had a bug.
Idempotency keys prevent duplicate requests from creating duplicate bookings or payments.

## Internationalization

- Dictionaries: `src/i18n/dictionaries/he.ts` (source of truth, defines the type) and `en.ts`
  (must have identical keys and placeholders — enforced by TypeScript and a unit test).
- Locale resolution: `locale` cookie → default `he`. Changing language updates the cookie and
  `profiles.locale`, so the preference follows the user across devices; it is re-applied at sign-in.
- `<html lang dir>` is set server-side; components use Tailwind logical utilities
  (`ms-`, `pe-`, `start-`, `border-e` …) so one markup serves RTL and LTR. Directional icons use
  the `flip-rtl` utility.
- Notifications are stored as `type + data` and rendered in the reader's language; a Hebrew text
  copy is stored as a fallback.
- Formatting (`src/lib/format.ts`): `Intl` with `he-IL` / `en-IL`, ILS currency, `Asia/Jerusalem`,
  Sunday-first weeks. Timestamps are stored in UTC (`timestamptz`).

## Rendering

`cacheComponents` is disabled on purpose: every page is per-user and authenticated and the root
`<html>` depends on the language cookie, so there is no useful static shell. Pages render on each
request (classic dynamic SSR).

## Design system

Tokens live in `src/app/globals.css` (`@theme`): navy `#0B1220` background, `#151F30` cards,
`#1E293B` surfaces, emerald `#22C55E` accent, warning `#F59E0B`, error `#EF4444`, Heebo font.
Reusable components are in `src/components/ui` (Button, Card, Badge, Avatar, KPI card,
ProgressBar/Ring, form controls, EmptyState, Logo). Portal shells are in `src/components/layout`.

## Repository layout

```text
src/
  app/            routes: auth/*, coach/*, player/*, api/*, server actions
  components/     ui/ (design system), layout/, coach/, player/, notifications/, auth/
  i18n/           config, dictionaries, server + client helpers
  lib/            supabase clients, auth/session, data loaders, packages, bookings, validation
  types/          generated database types
supabase/
  migrations/     version-controlled schema, RLS, storage, functions, cron
  tests/database/ pgTAP tests (RLS, booking, payments)
  seed.sql        development-only demo data
tests/            unit (Vitest) and e2e (Playwright)
landing/          static GitHub Pages landing page
docs/             architecture, database, deployment, implementation status
```

> The database tests live in `supabase/tests/database` (the Supabase CLI's convention for
> `supabase test db`) rather than `tests/database`.
