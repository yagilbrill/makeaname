-- Automation: reminders, low balance, expiring packages and the waiting list.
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
create or replace function tests.player(p_email text) returns uuid language sql security definer as $f$
  select p.id from public.players p join auth.users u on u.id = p.user_id where u.email = p_email $f$;
create or replace function tests.told(p_email text, p_type text) returns integer language sql security definer as $f$
  select count(*)::int from public.notifications n join auth.users u on u.id = n.user_id where u.email = p_email and n.type = p_type $f$;
grant execute on all functions in schema tests to authenticated, anon, service_role;
select plan(19);

-- Everything below is rolled back at the end.
delete from public.notifications;
delete from public.waiting_list;
insert into public.waiting_list (coach_id, player_id, preferred_days, preferred_time_start, preferred_time_end)
select p.coach_id, p.id, '{}', v.s::time, v.e::time
  from (values ('player02@makeaname.dev', null, null), ('player09@makeaname.dev', '00:00', '00:30'), ('player06@makeaname.dev', null, null)) v(email, s, e)
  join public.players p on p.id = tests.player(v.email);

-- ---------------------------------------------------------------- waiting list
select tests.login_as('player01@makeaname.dev');
select tests.put('slot', (select min(slot_start)::text from public.get_available_slots(current_date, current_date + 14)
                          where slot_start > now() + interval '2 days'));
select tests.put('s', public.book_session(tests.get('slot')::timestamptz, 'auto-1')::text);
select public.cancel_session(tests.get('s')::uuid);
select tests.logout();
select is(tests.told('player02@makeaname.dev', 'slot_available'), 1, 'a waiting player is told about a freed time');
select is((select (data ->> 'start_time')::timestamptz from public.notifications where type = 'slot_available'), tests.get('slot')::timestamptz, 'the offer is the freed time');
select is(tests.told('player09@makeaname.dev', 'slot_available'), 0, 'not told when the hours do not suit');
select is(tests.told('player06@makeaname.dev', 'slot_available'), 0, 'not told without a package that covers it');
select is(tests.told('player01@makeaname.dev', 'slot_available'), 0, 'the player who canceled is not told');
select is((select status from public.waiting_list where player_id = tests.player('player02@makeaname.dev')), 'notified', 'the entry records the offer');

select tests.login_as('player02@makeaname.dev');
select lives_ok($$select public.book_session(tests.get('slot')::timestamptz, 'auto-2')$$, 'the offered time can be booked');
select tests.logout();
select is((select status from public.waiting_list where player_id = tests.player('player02@makeaname.dev')), 'fulfilled', 'booking a suitable time ends the wait');

select tests.login_as('player09@makeaname.dev');
select throws_ok($$insert into public.waiting_list (coach_id, player_id) select coach_id, id from public.players$$, '23505', null, 'one live entry per player');
select throws_ok($$insert into public.waiting_list (coach_id, player_id) select coach_id, tests.player('player10@makeaname.dev') from public.players$$, '42501', null, 'a player cannot add someone else');
select is((select count(*) from public.waiting_list)::int, 1, 'a player sees only their own entry');
select tests.logout();

-- ---------------------------------------------------------------- reminders
update public.coaches set settings = settings || '{"session_reminder_hours": 2000, "low_balance_threshold": 2, "expiry_reminder_days": 7}';
update public.training_sessions set created_at = now() - interval '1 year' where status = 'scheduled';
update public.player_packages set expires_at = now() + interval '2 days'
 where player_id = tests.player('player10@makeaname.dev') and status = 'active';
update public.notification_preferences set reminders = false
 where user_id = (select user_id from public.players where id = tests.player('player10@makeaname.dev'));
select tests.put('mine', (select count(*)::text from public.training_sessions where player_id = tests.player('player01@makeaname.dev') and status = 'scheduled' and start_time > now()));

select tests.login_service();
select public.run_maintenance();
select public.run_maintenance();
select tests.logout();
select is(tests.told('player01@makeaname.dev', 'session_reminder'), tests.get('mine')::int, 'one reminder per session, however often the job runs');
select is(tests.told('player01@makeaname.dev', 'low_balance'), 0, 'no low-balance message above the limit');
select is(tests.told('player10@makeaname.dev', 'low_balance') + tests.told('player10@makeaname.dev', 'package_expiring'), 0, 'reminders can be switched off');

update public.notification_preferences set reminders = true;
update public.training_sessions set start_time = start_time + interval '1 minute', end_time = end_time + interval '1 minute'
 where player_id = tests.player('player01@makeaname.dev') and status = 'scheduled' and start_time > now();
select tests.login_service();
select public.run_maintenance();
select public.run_maintenance();
select tests.logout();
select is(tests.told('player10@makeaname.dev', 'low_balance'), 1, 'low balance is told once per package');
select is(tests.told('player10@makeaname.dev', 'package_expiring'), 1, 'an expiring package is told once');
select is(tests.told('player01@makeaname.dev', 'session_reminder'), tests.get('mine')::int * 2, 'a moved session is reminded again');
select is(tests.told('player07@makeaname.dev', 'low_balance'), 0, 'no low-balance message without a package');
select tests.login_as('player01@makeaname.dev');
select throws_ok('select public.run_maintenance()', '42501', null, 'players cannot run the job');
select tests.logout();

select * from finish();
rollback;
