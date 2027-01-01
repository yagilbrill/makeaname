-- Row Level Security: player and coach data isolation.
begin;
create extension if not exists pgtap with schema extensions;

create schema if not exists tests;
grant usage on schema tests to authenticated, anon, service_role;

-- Impersonate a user exactly as PostgREST would (role + JWT claims).
create or replace function tests.login_as(p_email text) returns void language plpgsql as $f$
declare v_id uuid;
begin
  perform set_config('role', 'postgres', true);
  select id into v_id from auth.users where email = p_email;
  if v_id is null then raise exception 'no such user %', p_email; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $f$;

create or replace function tests.login_service() returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform set_config('role', 'service_role', true);
end $f$;

create or replace function tests.logout() returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claims', '', true);
  perform set_config('role', 'postgres', true);
end $f$;

grant execute on all functions in schema tests to authenticated, anon, service_role;

-- Stash values across role switches.
create or replace function tests.put(k text, v text) returns void language sql as $f$ select set_config('tests.' || k, v, false) $f$;
create or replace function tests.get(k text) returns text language sql as $f$ select current_setting('tests.' || k) $f$;
grant execute on all functions in schema tests to authenticated, anon, service_role;

select plan(23);

-- ---------------------------------------------------------------- player view
select tests.login_as('player01@makeaname.dev');

select is((select count(*) from public.players)::int, 1, 'player sees only their own player row');
select is((select count(*) from public.player_packages where player_id <> private.current_player_id())::int, 0,
  'player cannot see other players'' packages');
select is((select count(*) from public.payments where player_id <> private.current_player_id())::int, 0,
  'player cannot see other players'' payments');
select is((select count(*) from public.training_sessions where player_id <> private.current_player_id())::int, 0,
  'player cannot see other players'' sessions');
select is((select count(*) from public.player_private_notes)::int, 0, 'player cannot read private coach notes about players');
select is((select count(*) from public.session_private_notes)::int, 0, 'player cannot read private session notes');
select is((select count(*) from public.session_summaries where publication_status <> 'published')::int, 0,
  'player cannot see draft summaries');
select is((select count(*) from public.notifications where user_id <> auth.uid())::int, 0,
  'player cannot see other users'' notifications');
select is((select count(*) from public.coaches)::int, 1, 'player sees only their own coach');
select is((select count(*) from public.availability_rules)::int, 0, 'player cannot read raw availability');
select is((select count(*) from public.audit_logs)::int, 0, 'player cannot read audit logs');

select throws_ok(
  $$ update public.player_packages set used_credits = 0 $$,
  '42501', null, 'player cannot modify package balances');
select throws_ok(
  $$ insert into public.payments (coach_id, player_id, amount, method, status)
     values (private.current_player_coach_id(), private.current_player_id(), 1, 'cash', 'paid') $$,
  '42501', null, 'player cannot record payments');
select throws_ok(
  $$ update public.profiles set role = 'coach' where id = auth.uid() $$,
  '42501', null, 'player cannot assign themselves the coach role');
select throws_ok(
  $$ select public.mark_payment_paid(gen_random_uuid(), 'x', 1) $$,
  '42501', null, 'player cannot call the server-only payment confirmation');
select throws_ok(
  $$ insert into public.session_summaries (session_id, coach_id, player_id, publication_status)
     select id, coach_id, player_id, 'published' from public.training_sessions limit 1 $$,
  '42501', null, 'player cannot publish coach feedback');

-- Players may update their own allowed fields only through the RPC.
select lives_ok($$ select public.update_my_player_profile('050-0000000', false, true) $$, 'player can update own phone/opt-ins');

-- ---------------------------------------------------------------- anonymous
select tests.logout();
set local role anon;
select throws_ok($$ select * from public.players $$, '42501', null, 'anonymous users cannot read any player data');
reset role;

-- ---------------------------------------------------------------- coach isolation
-- A second, independent coach (rolled back at the end).
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-c000-000000000002', 'authenticated',
        'authenticated', 'coach2@test.dev', 'x', now(), '{"role":"coach"}', '{}', now(), now());
insert into public.coaches (id, user_id, coach_name) values
  ('10000000-0000-4000-c000-000000000002', '00000000-0000-4000-c000-000000000002', 'מאמן שני');

select tests.login_as('coach2@test.dev');
select is((select count(*) from public.players)::int, 0, 'a coach cannot see another coach''s players');
select is((select count(*) from public.payments)::int, 0, 'a coach cannot see another coach''s payments');

-- Compare with the real total (read without RLS), not a fixed number: players may have been added.
select tests.logout();
select set_config('tests.own_players', (select count(*) from public.players p join public.coaches c on c.id = p.coach_id
  join auth.users u on u.id = c.user_id where u.email = 'coach@makeaname.dev')::text, false);
select tests.login_as('coach@makeaname.dev');
select is((select count(*) from public.players)::int, current_setting('tests.own_players')::int, 'coach sees all of their own players');
select cmp_ok(current_setting('tests.own_players')::int, '>=', 16, 'the demo players are present');
select is((select count(*) from public.player_private_notes)::int, 16, 'coach sees their private notes');

select * from finish();
rollback;
