-- =============================================================================
-- MakeAName — core schema
-- All timestamps are stored as timestamptz (UTC). Display tz: Asia/Jerusalem.
-- Designed multi-tenant: every business row hangs off coaches.id.
-- =============================================================================

create extension if not exists btree_gist with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- Helpers live in a non-exposed schema so PostgREST does not publish them.
create schema if not exists private;
grant usage on schema private to authenticated, anon, service_role;

-- -----------------------------------------------------------------------------
-- Generic triggers
-- -----------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  full_name   text,
  role        text not null default 'player' check (role in ('coach', 'player')),
  status      text not null default 'active' check (status in ('active', 'disabled')),
  locale      text not null default 'he' check (locale in ('he', 'en')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

-- Role comes ONLY from app_metadata (writable by service role only), never
-- from user_metadata, so users cannot self-assign the coach role.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := coalesce(new.raw_app_meta_data ->> 'role', 'player');
begin
  if v_role not in ('coach', 'player') then
    v_role := 'player';
  end if;
  insert into public.profiles (id, email, full_name, role, locale)
  values (
    new.id,
    coalesce(new.email, ''),
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    v_role,
    case when new.raw_user_meta_data ->> 'locale' = 'en' then 'en' else 'he' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- -----------------------------------------------------------------------------
-- Coaches (the business / tenant)
-- -----------------------------------------------------------------------------
create table public.coaches (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null unique references public.profiles (id) on delete restrict,
  business_name  text not null default 'MakeAName',
  coach_name     text not null,
  tagline        text,
  logo_path      text,
  phone          text,
  email          text,
  timezone       text not null default 'Asia/Jerusalem',
  currency       text not null default 'ILS' check (currency ~ '^[A-Z]{3}$'),
  default_locale text not null default 'he' check (default_locale in ('he', 'en')),
  onboarding_completed_at timestamptz,
  -- Operational settings. Defaults mirror src/lib/settings/defaults.ts
  settings       jsonb not null default jsonb_build_object(
    'session_duration_minutes', 60,
    'break_minutes', 15,
    'cancellation_window_hours', 24,
    'late_cancellation_policy', 'deduct',      -- 'deduct' | 'approval'
    'min_booking_notice_hours', 3,
    'max_advance_booking_days', 30,
    'max_sessions_per_day', 8,
    'default_package_validity_days', 90,
    'low_balance_threshold', 2,
    'expiry_reminder_days', 7,
    'session_reminder_hours', 24,
    'inactive_player_days', 21
  ),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create trigger coaches_updated_at before update on public.coaches
  for each row execute function private.set_updated_at();

create table public.training_locations (
  id          uuid primary key default gen_random_uuid(),
  coach_id    uuid not null references public.coaches (id) on delete cascade,
  name        text not null,
  address     text,
  notes       text,
  is_default  boolean not null default false,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
create index training_locations_coach_idx on public.training_locations (coach_id);
create unique index training_locations_one_default
  on public.training_locations (coach_id) where is_default;

-- -----------------------------------------------------------------------------
-- Players
-- -----------------------------------------------------------------------------
create table public.players (
  id                  uuid primary key default gen_random_uuid(),
  coach_id            uuid not null references public.coaches (id) on delete restrict,
  user_id             uuid unique references public.profiles (id) on delete set null,
  first_name          text not null check (length(trim(first_name)) > 0),
  last_name           text not null check (length(trim(last_name)) > 0),
  phone               text,
  email               text,
  date_of_birth       date,
  profile_image_path  text,
  position            text,
  level               text check (level in ('beginner', 'intermediate', 'advanced', 'professional')),
  club                text,
  goals               text,
  guardian_name       text,
  guardian_phone      text,
  guardian_email      text,
  guardian_relation   text,
  status              text not null default 'active'
                      check (status in ('invited', 'active', 'inactive', 'archived')),
  promo_opt_in        boolean not null default true,
  last_minute_opt_in  boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index players_coach_idx on public.players (coach_id, status);
create unique index players_coach_email_uq on public.players (coach_id, lower(email)) where email is not null;
create trigger players_updated_at before update on public.players
  for each row execute function private.set_updated_at();

-- Private coach notes are a separate table so RLS can hide them from players
-- entirely (RLS is row-level, not column-level).
create table public.player_private_notes (
  player_id   uuid primary key references public.players (id) on delete cascade,
  coach_id    uuid not null references public.coaches (id) on delete cascade,
  notes       text not null default '',
  updated_at  timestamptz not null default now()
);
create trigger player_private_notes_updated_at before update on public.player_private_notes
  for each row execute function private.set_updated_at();

-- Invitations: only a SHA-256 hash of the token is stored.
create table public.player_invitations (
  id           uuid primary key default gen_random_uuid(),
  coach_id     uuid not null references public.coaches (id) on delete cascade,
  player_id    uuid not null references public.players (id) on delete cascade,
  email        text not null,
  token_hash   text not null unique,
  expires_at   timestamptz not null,
  accepted_at  timestamptz,
  revoked_at   timestamptz,
  created_by   uuid references public.profiles (id),
  created_at   timestamptz not null default now()
);
create index player_invitations_player_idx on public.player_invitations (player_id);

-- -----------------------------------------------------------------------------
-- Packages & payments
-- -----------------------------------------------------------------------------
create table public.package_templates (
  id             uuid primary key default gen_random_uuid(),
  coach_id       uuid not null references public.coaches (id) on delete cascade,
  name           text not null,
  description    text,
  session_count  integer not null check (session_count > 0),
  price          numeric(10, 2) not null check (price >= 0),
  validity_days  integer not null check (validity_days > 0),
  training_type  text not null default 'personal',
  status         text not null default 'active' check (status in ('active', 'inactive')),
  sort_order     integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index package_templates_coach_idx on public.package_templates (coach_id, status);
create trigger package_templates_updated_at before update on public.package_templates
  for each row execute function private.set_updated_at();

create table public.payments (
  id                       uuid primary key default gen_random_uuid(),
  coach_id                 uuid not null references public.coaches (id) on delete restrict,
  player_id                uuid not null references public.players (id) on delete restrict,
  amount                   numeric(10, 2) not null check (amount >= 0),
  refunded_amount          numeric(10, 2) not null default 0 check (refunded_amount >= 0),
  currency                 text not null default 'ILS',
  method                   text not null check (method in ('credit_card', 'cash', 'bank_transfer', 'bit', 'other')),
  provider                 text not null default 'manual' check (provider in ('manual', 'grow', 'mock')),
  provider_transaction_id  text,
  provider_checkout_url    text,
  status                   text not null default 'pending'
                           check (status in ('pending', 'paid', 'failed', 'refunded', 'partially_refunded', 'canceled')),
  paid_at                  timestamptz,
  notes                    text,
  idempotency_key          text unique,
  recorded_by              uuid references public.profiles (id),
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  constraint payments_refund_le_amount check (refunded_amount <= amount)
);
create unique index payments_provider_tx_uq on public.payments (provider, provider_transaction_id)
  where provider_transaction_id is not null;
create index payments_coach_idx on public.payments (coach_id, status, created_at desc);
create index payments_player_idx on public.payments (player_id, created_at desc);
create trigger payments_updated_at before update on public.payments
  for each row execute function private.set_updated_at();

create table public.player_packages (
  id                   uuid primary key default gen_random_uuid(),
  coach_id             uuid not null references public.coaches (id) on delete restrict,
  player_id            uuid not null references public.players (id) on delete restrict,
  package_template_id  uuid references public.package_templates (id) on delete set null,
  -- snapshot of the template at purchase time (templates may change later)
  name                 text not null,
  price                numeric(10, 2) not null check (price >= 0),
  training_type        text not null default 'personal',
  total_credits        integer not null check (total_credits >= 0),
  used_credits         integer not null default 0 check (used_credits >= 0),
  reserved_credits     integer not null default 0 check (reserved_credits >= 0),
  available_credits    integer generated always as (total_credits - used_credits - reserved_credits) stored,
  validity_days        integer not null check (validity_days > 0),
  purchased_at         timestamptz not null default now(),
  activated_at         timestamptz,
  expires_at           timestamptz,
  status               text not null default 'pending_payment'
                       check (status in ('pending_payment', 'active', 'expired', 'completed', 'frozen', 'canceled')),
  payment_id           uuid references public.payments (id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint player_packages_credits_le_total check (used_credits + reserved_credits <= total_credits),
  constraint player_packages_active_has_expiry check (status <> 'active' or (activated_at is not null and expires_at is not null))
);
create index player_packages_player_idx on public.player_packages (player_id, status, expires_at);
create index player_packages_coach_idx on public.player_packages (coach_id, status, expires_at);
create trigger player_packages_updated_at before update on public.player_packages
  for each row execute function private.set_updated_at();

create table public.package_transactions (
  id                 uuid primary key default gen_random_uuid(),
  player_package_id  uuid not null references public.player_packages (id) on delete cascade,
  session_id         uuid,
  transaction_type   text not null check (transaction_type in (
                       'grant', 'reserve', 'release', 'consume', 'unconsume',
                       'late_cancel_deduct', 'adjust', 'extend', 'expire', 'activate', 'cancel')),
  credit_amount      integer not null default 0,
  reason             text,
  metadata           jsonb not null default '{}'::jsonb,
  created_by         uuid references public.profiles (id),
  created_at         timestamptz not null default now()
);
create index package_transactions_pkg_idx on public.package_transactions (player_package_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Scheduling
-- -----------------------------------------------------------------------------
create table public.availability_rules (
  id           uuid primary key default gen_random_uuid(),
  coach_id     uuid not null references public.coaches (id) on delete cascade,
  day_of_week  smallint not null check (day_of_week between 0 and 6), -- 0 = Sunday
  start_time   time not null,
  end_time     time not null,
  location_id  uuid references public.training_locations (id) on delete set null,
  valid_from   date,
  valid_until  date,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  constraint availability_rules_time_order check (end_time > start_time)
);
create index availability_rules_coach_idx on public.availability_rules (coach_id, day_of_week);

create table public.availability_exceptions (
  id           uuid primary key default gen_random_uuid(),
  coach_id     uuid not null references public.coaches (id) on delete cascade,
  start_time   timestamptz not null,
  end_time     timestamptz not null,
  type         text not null check (type in ('blocked', 'vacation', 'personal', 'external_busy', 'extra_availability')),
  title        text,
  location_id  uuid references public.training_locations (id) on delete set null,
  external_ref text,
  created_at   timestamptz not null default now(),
  constraint availability_exceptions_time_order check (end_time > start_time)
);
create index availability_exceptions_coach_idx on public.availability_exceptions using gist (coach_id, tstzrange(start_time, end_time, '[)'));

create table public.training_sessions (
  id                   uuid primary key default gen_random_uuid(),
  coach_id             uuid not null references public.coaches (id) on delete restrict,
  player_id            uuid not null references public.players (id) on delete restrict,
  player_package_id    uuid references public.player_packages (id) on delete restrict,
  location_id          uuid references public.training_locations (id) on delete set null,
  start_time           timestamptz not null,
  end_time             timestamptz not null,
  training_type        text not null default 'personal',
  status               text not null default 'scheduled'
                       check (status in ('scheduled', 'completed', 'canceled', 'late_canceled', 'no_show', 'pending_approval')),
  -- credit_state makes credit operations idempotent: a credit can only move
  -- reserved -> consumed or reserved -> released once.
  credit_state         text not null default 'none' check (credit_state in ('none', 'reserved', 'consumed', 'released')),
  plan                 text,
  cancellation_reason  text,
  canceled_at          timestamptz,
  canceled_by          uuid references public.profiles (id),
  completed_at         timestamptz,
  idempotency_key      text,
  external_event_id    text,
  created_by           uuid references public.profiles (id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint training_sessions_time_order check (end_time > start_time),
  constraint training_sessions_credit_needs_package check (credit_state = 'none' or player_package_id is not null),
  -- The coach cannot be in two places at once: no overlapping live sessions.
  constraint training_sessions_no_overlap exclude using gist (
    coach_id with =,
    tstzrange(start_time, end_time, '[)') with &&
  ) where (status in ('scheduled', 'pending_approval', 'completed'))
);
create unique index training_sessions_idempotency_uq on public.training_sessions (player_id, idempotency_key)
  where idempotency_key is not null;
create index training_sessions_coach_time_idx on public.training_sessions (coach_id, start_time);
create index training_sessions_player_time_idx on public.training_sessions (player_id, start_time desc);
create trigger training_sessions_updated_at before update on public.training_sessions
  for each row execute function private.set_updated_at();

alter table public.package_transactions
  add constraint package_transactions_session_fk
  foreign key (session_id) references public.training_sessions (id) on delete set null;

-- -----------------------------------------------------------------------------
-- Player development
-- -----------------------------------------------------------------------------
create table public.learning_topics (
  id           uuid primary key default gen_random_uuid(),
  coach_id     uuid not null references public.coaches (id) on delete cascade,
  title        text not null,
  description  text,
  category     text,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  unique (coach_id, title)
);

create table public.training_programs (
  id               uuid primary key default gen_random_uuid(),
  coach_id         uuid not null references public.coaches (id) on delete cascade,
  player_id        uuid not null references public.players (id) on delete cascade,
  title            text not null,
  goals            text[] not null default '{}',
  description      text,
  recommendations  text,
  progress         smallint not null default 0 check (progress between 0 and 100),
  start_date       date not null default current_date,
  target_date      date,
  status           text not null default 'active' check (status in ('draft', 'active', 'completed', 'archived')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index training_programs_player_idx on public.training_programs (player_id, status);
create trigger training_programs_updated_at before update on public.training_programs
  for each row execute function private.set_updated_at();

create table public.player_learning_topics (
  id              uuid primary key default gen_random_uuid(),
  coach_id        uuid not null references public.coaches (id) on delete cascade,
  player_id       uuid not null references public.players (id) on delete cascade,
  topic_id        uuid not null references public.learning_topics (id) on delete cascade,
  program_id      uuid references public.training_programs (id) on delete set null,
  status          text not null default 'not_started'
                  check (status in ('not_started', 'in_progress', 'needs_reinforcement', 'completed')),
  priority        text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  coach_feedback  text,
  updated_at      timestamptz not null default now(),
  unique (player_id, topic_id)
);
create trigger player_learning_topics_updated_at before update on public.player_learning_topics
  for each row execute function private.set_updated_at();

create table public.session_summaries (
  id                     uuid primary key default gen_random_uuid(),
  session_id             uuid not null unique references public.training_sessions (id) on delete cascade,
  coach_id               uuid not null references public.coaches (id) on delete cascade,
  player_id              uuid not null references public.players (id) on delete cascade,
  objectives             text,
  achievements           text,
  improvements           text,
  key_points             text,
  recommended_exercises  text,
  next_session_prep      text,
  player_feedback        text,
  publication_status     text not null default 'draft' check (publication_status in ('draft', 'published')),
  published_at           timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create trigger session_summaries_updated_at before update on public.session_summaries
  for each row execute function private.set_updated_at();

-- Private notes split out for the same reason as player_private_notes.
create table public.session_private_notes (
  session_id  uuid primary key references public.training_sessions (id) on delete cascade,
  coach_id    uuid not null references public.coaches (id) on delete cascade,
  notes       text not null default '',
  updated_at  timestamptz not null default now()
);

create table public.session_topics (
  session_id  uuid not null references public.training_sessions (id) on delete cascade,
  topic_id    uuid not null references public.learning_topics (id) on delete cascade,
  primary key (session_id, topic_id)
);
create index session_topics_topic_idx on public.session_topics (topic_id);

-- -----------------------------------------------------------------------------
-- Educational content
-- -----------------------------------------------------------------------------
create table public.educational_content (
  id                uuid primary key default gen_random_uuid(),
  coach_id          uuid not null references public.coaches (id) on delete cascade,
  title             text not null,
  description       text,
  type              text not null check (type in (
                      'youtube', 'video_link', 'video_upload', 'pdf', 'image',
                      'article', 'link', 'exercise', 'instruction')),
  category          text,
  storage_path      text,
  external_url      text,
  body              text,
  thumbnail_url     text,
  duration_minutes  integer check (duration_minutes is null or duration_minutes > 0),
  visibility        text not null default 'draft' check (visibility in ('private', 'selected', 'all_active', 'draft')),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index educational_content_coach_idx on public.educational_content (coach_id, visibility);
create trigger educational_content_updated_at before update on public.educational_content
  for each row execute function private.set_updated_at();

create table public.content_topics (
  content_id  uuid not null references public.educational_content (id) on delete cascade,
  topic_id    uuid not null references public.learning_topics (id) on delete cascade,
  primary key (content_id, topic_id)
);

create table public.content_assignments (
  id            uuid primary key default gen_random_uuid(),
  content_id    uuid not null references public.educational_content (id) on delete cascade,
  player_id     uuid not null references public.players (id) on delete cascade,
  session_id    uuid references public.training_sessions (id) on delete set null,
  assigned_at   timestamptz not null default now(),
  opened_at     timestamptz,
  completed_at  timestamptz,
  unique (content_id, player_id)
);
create index content_assignments_player_idx on public.content_assignments (player_id);

-- -----------------------------------------------------------------------------
-- Notifications, waiting list, audit
-- -----------------------------------------------------------------------------
create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  coach_id    uuid references public.coaches (id) on delete cascade,
  type        text not null,
  title       text not null,
  message     text not null,
  action_url  text,
  data        jsonb not null default '{}'::jsonb,
  dedupe_key  text unique,   -- makes scheduled jobs idempotent
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

create table public.notification_preferences (
  user_id      uuid primary key references public.profiles (id) on delete cascade,
  promotional  boolean not null default true,
  reminders    boolean not null default true,
  channels     jsonb not null default '{"in_app": true, "email": false, "push": false, "sms": false, "whatsapp": false}'::jsonb,
  updated_at   timestamptz not null default now()
);

create table public.waiting_list (
  id                    uuid primary key default gen_random_uuid(),
  coach_id              uuid not null references public.coaches (id) on delete cascade,
  player_id             uuid not null references public.players (id) on delete cascade,
  preferred_days        smallint[] not null default '{}',
  preferred_time_start  time,
  preferred_time_end    time,
  notes                 text,
  status                text not null default 'active' check (status in ('active', 'notified', 'fulfilled', 'removed')),
  last_notified_at      timestamptz,
  created_at            timestamptz not null default now()
);
create index waiting_list_coach_idx on public.waiting_list (coach_id, status);

create table public.audit_logs (
  id              uuid primary key default gen_random_uuid(),
  coach_id        uuid references public.coaches (id) on delete set null,
  actor_id        uuid references public.profiles (id) on delete set null,
  action          text not null,
  entity_type     text not null,
  entity_id       uuid,
  previous_value  jsonb,
  new_value       jsonb,
  created_at      timestamptz not null default now()
);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id, created_at desc);
create index audit_logs_coach_idx on public.audit_logs (coach_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Tenant helpers (SECURITY DEFINER so RLS policies can call them cheaply
-- without recursive policy evaluation).
-- -----------------------------------------------------------------------------
create or replace function private.current_coach_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.id from public.coaches c where c.user_id = (select auth.uid())
$$;

create or replace function private.current_player_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.players p
  where p.user_id = (select auth.uid()) and p.status <> 'archived'
$$;

-- The coach that the current player belongs to.
create or replace function private.current_player_coach_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.coach_id from public.players p
  where p.user_id = (select auth.uid()) and p.status <> 'archived'
$$;

grant execute on function private.current_coach_id() to authenticated;
grant execute on function private.current_player_id() to authenticated;
grant execute on function private.current_player_coach_id() to authenticated;

-- -----------------------------------------------------------------------------
-- Integrity guards: balances, statuses and timing of sessions may only be
-- changed by the transactional SECURITY DEFINER functions (which run as the
-- table owner), never by a direct UPDATE from an API role.
-- -----------------------------------------------------------------------------
create or replace function private.guard_player_package_columns()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.total_credits is distinct from old.total_credits
       or new.used_credits is distinct from old.used_credits
       or new.reserved_credits is distinct from old.reserved_credits
       or new.status is distinct from old.status
       or new.expires_at is distinct from old.expires_at
       or new.activated_at is distinct from old.activated_at
       or new.payment_id is distinct from old.payment_id
       or new.player_id is distinct from old.player_id
       or new.coach_id is distinct from old.coach_id then
      raise exception 'package balance/status can only be changed through package functions'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
create trigger player_packages_guard before update on public.player_packages
  for each row execute function private.guard_player_package_columns();

create or replace function private.guard_session_columns()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.status is distinct from old.status
       or new.credit_state is distinct from old.credit_state
       or new.player_package_id is distinct from old.player_package_id
       or new.player_id is distinct from old.player_id
       or new.coach_id is distinct from old.coach_id
       or new.start_time is distinct from old.start_time
       or new.end_time is distinct from old.end_time then
      raise exception 'session status/credits/time can only be changed through session functions'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
create trigger training_sessions_guard before update on public.training_sessions
  for each row execute function private.guard_session_columns();

create or replace function private.guard_payment_columns()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.status is distinct from old.status
       or new.amount is distinct from old.amount
       or new.refunded_amount is distinct from old.refunded_amount
       or new.provider is distinct from old.provider
       or new.provider_transaction_id is distinct from old.provider_transaction_id
       or new.paid_at is distinct from old.paid_at
       or new.player_id is distinct from old.player_id
       or new.coach_id is distinct from old.coach_id then
      raise exception 'payment status/amount can only be changed through payment functions'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
create trigger payments_guard before update on public.payments
  for each row execute function private.guard_payment_columns();
