# Database

PostgreSQL on Supabase. All schema changes are SQL migrations in `supabase/migrations`.

| Migration | Contents |
|---|---|
| `…0001_core_schema.sql` | Tables, constraints, indexes, tenant helpers, guard triggers |
| `…0002_row_level_security.sql` | RLS enabled on every table + policies + column grants |
| `…0003_storage.sql` | Private buckets and storage policies |
| `…0004_business_functions.sql` | Transactional functions (booking, credits, payments) + EXECUTE grants |
| `…0005_scheduled_jobs.sql` | pg_cron schedule for `run_maintenance()` |

## Multi-tenancy

Every business row carries `coach_id` (directly or through its parent). `coaches` is the tenant.
`private.current_coach_id()`, `private.current_player_id()` and `private.current_player_coach_id()`
(SECURITY DEFINER, in the non-exposed `private` schema) resolve the caller's tenant from `auth.uid()`
and are used by all policies. The design supports many independent coaches; the first release has one.

## Entities

| Table | Notes |
|---|---|
| `profiles` | 1:1 with `auth.users`. `role` (`coach`/`player`) is set by trigger from **app_metadata** only. Users may update only `full_name`, `locale`. |
| `coaches` | Business identity (name, tagline, logo), `timezone`, `currency`, `settings` jsonb (durations, cancellation policy, thresholds). |
| `training_locations` | Per coach; one default. |
| `players` | Profile, guardian contact, status (`invited/active/inactive/archived`), promo/last-minute opt-ins. |
| `player_private_notes` | Coach-only notes — separate table so players can never read them. |
| `player_invitations` | SHA-256 token hash, expiry, single use (`accepted_at`), revocable. Token hash column not selectable by API roles. |
| `package_templates` | Configurable catalog: sessions, price (ILS), validity, training type, active flag. |
| `player_packages` | Snapshot of template at purchase; `total/used/reserved` credits; **`available_credits` generated column**; status `pending_payment/active/expired/completed/frozen/canceled` (“low balance” is derived, not stored). |
| `package_transactions` | Append-only ledger of every credit movement (`grant, reserve, release, consume, unconsume, late_cancel_deduct, adjust, extend, expire, activate, cancel`). |
| `payments` | Manual / Grow / mock; status `pending/paid/failed/refunded/partially_refunded/canceled`; unique `(provider, provider_transaction_id)`; idempotency key. No card data. |
| `availability_rules` | Weekly recurring windows (0 = Sunday), optional validity range and location. |
| `availability_exceptions` | `blocked/vacation/personal/external_busy` (subtract) and `extra_availability` (add). |
| `training_sessions` | `start_time/end_time` timestamptz (UTC); status `scheduled/completed/canceled/late_canceled/no_show/pending_approval`; **`credit_state`** `none/reserved/consumed/released`; idempotency key; exclusion constraint against overlap. |
| `learning_topics`, `player_learning_topics` | Reusable topics; per-player status/priority/feedback. |
| `training_programs` | Per player: goals[], progress, dates, status. |
| `session_summaries` | Structured feedback, `draft/published`. Players see published only. |
| `session_private_notes` | Coach-only per-session notes. |
| `session_topics` | Topics covered per session (drives “recurring topics” analysis). |
| `educational_content`, `content_topics`, `content_assignments` | Library, visibility `private/selected/all_active/draft`, opened/completed tracking (no claims about watch time). |
| `notifications` | `type` + `data` payload + Hebrew fallback text; `dedupe_key` unique for idempotent jobs. |
| `notification_preferences` | Promotional opt-out and channel preferences. |
| `waiting_list` | Preferred days/time ranges; players may add/remove themselves. |
| `audit_logs` | Coach overrides (status changes, manual adjustments, extensions). |

## Integrity rules enforced in the database

- `used_credits + reserved_credits <= total_credits`, all ≥ 0 (check constraints).
- Active packages must have `activated_at` and `expires_at`.
- No two live sessions of the same coach may overlap (`EXCLUDE USING gist`).
- Guard triggers reject direct changes by API roles to: package credits/status/expiry, payment
  status/amount, and session status/credit state/time. Only the SECURITY DEFINER functions (which
  run as the table owner) may change them.
- Repeated operations are no-ops: completing twice, cancelling twice, confirming a payment twice,
  duplicate webhooks, retried bookings with the same idempotency key.

## Functions (public API, called via `supabase.rpc`)

| Function | Caller | Purpose |
|---|---|---|
| `get_available_slots(from, to)` | coach, player | Free slots only (no other players' data) |
| `book_session(start, idempotency_key?, player_id?, location_id?, end?, plan?)` | player (grid slots only) / coach (any free time) | Atomic booking + credit reservation + notifications |
| `cancel_session(id, reason?, charge?)` | player / coach | Applies cancellation policy; releases or deducts exactly once |
| `resolve_cancellation_request(id, charge)` | coach | Approve late-cancel requests (policy = approval) |
| `reschedule_session(id, new_start, new_end?, location?)` | player (outside window) / coach | Validates slot + package validity |
| `complete_session(id)`, `mark_no_show(id, charge)` | coach | Consume the reserved credit once |
| `reopen_session(id, reason)` | coach | Authorized reversal; audited |
| `assign_package(player, template, mark_paid, method, amount?, notes?, idempotency_key?)` | coach | Creates payment + package; activates if paid |
| `confirm_manual_payment(payment, method?)` | coach | Cash/Bit/transfer confirmation → activation |
| `request_package_purchase(template, provider)` | player | Pending payment + package for hosted checkout |
| `mark_payment_paid(payment, provider_tx, amount)`, `mark_payment_failed(…)` | **service role only** | Called after verifying a provider webhook |
| `adjust_package_credits(pkg, delta, reason)` | coach | Mandatory reason; cannot go below committed credits |
| `extend_package(pkg, new_date, reason)`, `set_package_frozen`, `cancel_package` | coach | Audited package changes |
| `update_my_player_profile(phone?, promo?, last_minute?)` | player | The only way players edit their record |
| `mark_content_progress(content, 'opened'/'completed')` | player | Content tracking |
| `run_maintenance()` | **service role / pg_cron** | Expire packages + notify (idempotent) |

Errors are raised with a stable code as the message (e.g. `slot_unavailable`,
`no_eligible_package`, `reason_required`), mapped to translated text by `src/lib/errors.ts`.

## Time zones

All instants are `timestamptz` (UTC). Local logic (availability windows, day boundaries, package
expiry at 23:59:59 local time) uses the coach's `timezone` (default `Asia/Jerusalem`) with
`AT TIME ZONE`, which is DST-correct.

## Storage buckets (all private)

`business-logos`, `profile-images`, `content`, `player-documents`. Object paths start with the
coach id (and player id for player-owned files); policies check those path segments. Files are
served through short-lived signed URLs.

## Types

`src/types/database.ts` is generated: `npm run db:types` (CI checks it is up to date).
