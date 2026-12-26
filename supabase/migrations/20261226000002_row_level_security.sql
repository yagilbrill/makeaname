-- =============================================================================
-- Row Level Security
-- Principles:
--   * Coaches see only rows whose coach_id = their coach id.
--   * Players see only their own rows (and their coach's public catalog).
--   * Balances, payment status and session status are NEVER writable directly
--     by API roles; they change only through SECURITY DEFINER functions
--     (see 0004) and the guard triggers (see 0001).
--   * Private coach notes live in separate tables with coach-only policies.
-- =============================================================================

alter table public.profiles                 enable row level security;
alter table public.coaches                  enable row level security;
alter table public.training_locations       enable row level security;
alter table public.players                  enable row level security;
alter table public.player_private_notes     enable row level security;
alter table public.player_invitations       enable row level security;
alter table public.package_templates        enable row level security;
alter table public.payments                 enable row level security;
alter table public.player_packages          enable row level security;
alter table public.package_transactions     enable row level security;
alter table public.availability_rules       enable row level security;
alter table public.availability_exceptions  enable row level security;
alter table public.training_sessions        enable row level security;
alter table public.learning_topics          enable row level security;
alter table public.training_programs        enable row level security;
alter table public.player_learning_topics   enable row level security;
alter table public.session_summaries        enable row level security;
alter table public.session_private_notes    enable row level security;
alter table public.session_topics           enable row level security;
alter table public.educational_content      enable row level security;
alter table public.content_topics           enable row level security;
alter table public.content_assignments      enable row level security;
alter table public.notifications            enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.waiting_list             enable row level security;
alter table public.audit_logs               enable row level security;

-- Anonymous visitors get nothing from any table.
revoke all on all tables in schema public from anon;

-- ----------------------------------------------------------------------------- profiles
create policy profiles_select_own on public.profiles
  for select to authenticated using (id = (select auth.uid()));
-- Coaches may see profiles of their own players (for email/locale).
create policy profiles_select_coach_players on public.profiles
  for select to authenticated using (
    exists (select 1 from public.players p
            where p.user_id = profiles.id and p.coach_id = (select private.current_coach_id()))
  );
-- Users may only change their own name/locale; role/status are not updatable.
revoke update on public.profiles from authenticated;
grant update (full_name, locale) on public.profiles to authenticated;
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ----------------------------------------------------------------------------- coaches
create policy coaches_select_own on public.coaches
  for select to authenticated using (user_id = (select auth.uid()));
create policy coaches_select_for_player on public.coaches
  for select to authenticated using (id = (select private.current_player_coach_id()));
create policy coaches_update_own on public.coaches
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- user_id is immutable for API roles.
revoke update on public.coaches from authenticated;
grant update (business_name, coach_name, tagline, logo_path, phone, email, timezone, currency,
              default_locale, settings, onboarding_completed_at) on public.coaches to authenticated;

-- ----------------------------------------------------------------------------- training_locations
create policy locations_coach_all on public.training_locations
  for all to authenticated
  using (coach_id = (select private.current_coach_id()))
  with check (coach_id = (select private.current_coach_id()));
create policy locations_player_select on public.training_locations
  for select to authenticated
  using (active and coach_id = (select private.current_player_coach_id()));

-- ----------------------------------------------------------------------------- players
create policy players_coach_all on public.players
  for all to authenticated
  using (coach_id = (select private.current_coach_id()))
  with check (coach_id = (select private.current_coach_id()));
create policy players_select_self on public.players
  for select to authenticated using (user_id = (select auth.uid()));
-- Players update their own permitted fields through public.update_my_player_profile().

create policy player_private_notes_coach_all on public.player_private_notes
  for all to authenticated
  using (coach_id = (select private.current_coach_id()))
  with check (coach_id = (select private.current_coach_id()));

-- Invitations are created/consumed server-side with the service role.
create policy invitations_coach_select on public.player_invitations
  for select to authenticated using (coach_id = (select private.current_coach_id()));
-- A column-level revoke does not override a table-level grant, so re-grant
-- SELECT on every column except token_hash.
revoke all on public.player_invitations from authenticated;
grant select (id, coach_id, player_id, email, expires_at, accepted_at, revoked_at, created_by, created_at)
  on public.player_invitations to authenticated;

-- ----------------------------------------------------------------------------- package_templates
create policy templates_coach_all on public.package_templates
  for all to authenticated
  using (coach_id = (select private.current_coach_id()))
  with check (coach_id = (select private.current_coach_id()));
create policy templates_player_select on public.package_templates
  for select to authenticated
  using (status = 'active' and coach_id = (select private.current_player_coach_id()));

-- ----------------------------------------------------------------------------- payments
create policy payments_coach_select on public.payments
  for select to authenticated using (coach_id = (select private.current_coach_id()));
create policy payments_coach_update_notes on public.payments
  for update to authenticated
  using (coach_id = (select private.current_coach_id()))
  with check (coach_id = (select private.current_coach_id()));
create policy payments_player_select on public.payments
  for select to authenticated using (player_id = (select private.current_player_id()));
revoke insert, delete on public.payments from authenticated;

-- ----------------------------------------------------------------------------- player_packages
create policy packages_coach_select on public.player_packages
  for select to authenticated using (coach_id = (select private.current_coach_id()));
create policy packages_player_select on public.player_packages
  for select to authenticated using (player_id = (select private.current_player_id()));
revoke insert, update, delete on public.player_packages from authenticated;

create policy package_tx_coach_select on public.package_transactions
  for select to authenticated using (
    exists (select 1 from public.player_packages pp
            where pp.id = package_transactions.player_package_id
              and pp.coach_id = (select private.current_coach_id())));
create policy package_tx_player_select on public.package_transactions
  for select to authenticated using (
    exists (select 1 from public.player_packages pp
            where pp.id = package_transactions.player_package_id
              and pp.player_id = (select private.current_player_id())));
revoke insert, update, delete on public.package_transactions from authenticated;

-- ----------------------------------------------------------------------------- availability
-- Players never read availability tables directly; they call get_available_slots().
create policy availability_rules_coach_all on public.availability_rules
  for all to authenticated
  using (coach_id = (select private.current_coach_id()))
  with check (coach_id = (select private.current_coach_id()));
create policy availability_exceptions_coach_all on public.availability_exceptions
  for all to authenticated
  using (coach_id = (select private.current_coach_id()))
  with check (coach_id = (select private.current_coach_id()));

-- ----------------------------------------------------------------------------- training_sessions
create policy sessions_coach_select on public.training_sessions
  for select to authenticated using (coach_id = (select private.current_coach_id()));
-- Coach may edit the plan / location; status, credits and time are guarded by trigger.
create policy sessions_coach_update on public.training_sessions
  for update to authenticated
  using (coach_id = (select private.current_coach_id()))
  with check (coach_id = (select private.current_coach_id()));
create policy sessions_player_select on public.training_sessions
  for select to authenticated using (player_id = (select private.current_player_id()));
revoke insert, delete on public.training_sessions from authenticated;

-- ----------------------------------------------------------------------------- development
create policy topics_coach_all on public.learning_topics
  for all to authenticated
  using (coach_id = (select private.current_coach_id()))
  with check (coach_id = (select private.current_coach_id()));
create policy topics_player_select on public.learning_topics
  for select to authenticated using (coach_id = (select private.current_player_coach_id()));

create policy programs_coach_all on public.training_programs
  for all to authenticated
  using (coach_id = (select private.current_coach_id()))
  with check (coach_id = (select private.current_coach_id()));
create policy programs_player_select on public.training_programs
  for select to authenticated
  using (status <> 'draft' and player_id = (select private.current_player_id()));

create policy player_topics_coach_all on public.player_learning_topics
  for all to authenticated
  using (coach_id = (select private.current_coach_id()))
  with check (coach_id = (select private.current_coach_id()));
create policy player_topics_player_select on public.player_learning_topics
  for select to authenticated using (player_id = (select private.current_player_id()));

create policy summaries_coach_all on public.session_summaries
  for all to authenticated
  using (coach_id = (select private.current_coach_id()))
  with check (coach_id = (select private.current_coach_id()));
-- Players see only PUBLISHED summaries of their own sessions.
create policy summaries_player_select on public.session_summaries
  for select to authenticated
  using (publication_status = 'published' and player_id = (select private.current_player_id()));

create policy session_private_notes_coach_all on public.session_private_notes
  for all to authenticated
  using (coach_id = (select private.current_coach_id()))
  with check (coach_id = (select private.current_coach_id()));

create policy session_topics_coach_all on public.session_topics
  for all to authenticated
  using (exists (select 1 from public.training_sessions s
                 where s.id = session_topics.session_id and s.coach_id = (select private.current_coach_id())))
  with check (exists (select 1 from public.training_sessions s
                 where s.id = session_topics.session_id and s.coach_id = (select private.current_coach_id())));
create policy session_topics_player_select on public.session_topics
  for select to authenticated
  using (exists (select 1 from public.session_summaries ss
                 where ss.session_id = session_topics.session_id
                   and ss.publication_status = 'published'
                   and ss.player_id = (select private.current_player_id())));

-- ----------------------------------------------------------------------------- content
create policy content_coach_all on public.educational_content
  for all to authenticated
  using (coach_id = (select private.current_coach_id()))
  with check (coach_id = (select private.current_coach_id()));
create policy content_player_select on public.educational_content
  for select to authenticated
  using (
    visibility <> 'draft'
    and coach_id = (select private.current_player_coach_id())
    and (
      visibility = 'all_active'
      or exists (select 1 from public.content_assignments ca
                 where ca.content_id = educational_content.id
                   and ca.player_id = (select private.current_player_id()))
    )
  );

create policy content_topics_coach_all on public.content_topics
  for all to authenticated
  using (exists (select 1 from public.educational_content c
                 where c.id = content_topics.content_id and c.coach_id = (select private.current_coach_id())))
  with check (exists (select 1 from public.educational_content c
                 where c.id = content_topics.content_id and c.coach_id = (select private.current_coach_id())));
create policy content_topics_player_select on public.content_topics
  for select to authenticated
  using (exists (select 1 from public.educational_content c where c.id = content_topics.content_id));

create policy assignments_coach_all on public.content_assignments
  for all to authenticated
  using (exists (select 1 from public.players p
                 where p.id = content_assignments.player_id and p.coach_id = (select private.current_coach_id())))
  with check (exists (select 1 from public.players p
                 where p.id = content_assignments.player_id and p.coach_id = (select private.current_coach_id())));
create policy assignments_player_select on public.content_assignments
  for select to authenticated using (player_id = (select private.current_player_id()));
-- Players mark opened/completed through public.mark_content_progress().

-- ----------------------------------------------------------------------------- notifications
create policy notifications_select_own on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_update_own on public.notifications
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke insert, delete on public.notifications from authenticated;
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy notification_prefs_own on public.notification_preferences
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ----------------------------------------------------------------------------- waiting list
create policy waiting_list_coach_all on public.waiting_list
  for all to authenticated
  using (coach_id = (select private.current_coach_id()))
  with check (coach_id = (select private.current_coach_id()));
create policy waiting_list_player_select on public.waiting_list
  for select to authenticated using (player_id = (select private.current_player_id()));
create policy waiting_list_player_insert on public.waiting_list
  for insert to authenticated
  with check (player_id = (select private.current_player_id())
              and coach_id = (select private.current_player_coach_id())
              and status = 'active');
create policy waiting_list_player_update on public.waiting_list
  for update to authenticated
  using (player_id = (select private.current_player_id()))
  with check (player_id = (select private.current_player_id())
              and coach_id = (select private.current_player_coach_id())
              and status in ('active', 'removed'));

-- ----------------------------------------------------------------------------- audit
create policy audit_coach_select on public.audit_logs
  for select to authenticated using (coach_id = (select private.current_coach_id()));
revoke insert, update, delete on public.audit_logs from authenticated;
