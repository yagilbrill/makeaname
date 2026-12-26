-- Booking engine: availability, conflicts, idempotency and credit movements.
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
select plan(28);

-- Package helpers read as postgres (bypass RLS) for verification.
create or replace function tests.pkg_of(p_email text) returns public.player_packages language sql as $f$
  select pp.* from public.player_packages pp
  join public.players p on p.id = pp.player_id
  join auth.users u on u.id = p.user_id
  where u.email = p_email and pp.status = 'active'
  order by pp.expires_at limit 1
$f$;

-- Free up a known booking window for deterministic tests: block nothing,
-- but pick two free slots at least 2 days ahead.
select tests.login_as('player01@makeaname.dev');
select ok((select count(*) from public.get_available_slots(current_date, current_date + 14)) > 0,
  'player sees available slots');
select tests.put('slot1', (select min(slot_start)::text from public.get_available_slots(current_date, current_date + 14)
                           where slot_start > now() + interval '2 days'));
select tests.put('slot2', (select min(slot_start)::text from public.get_available_slots(current_date, current_date + 14)
                           where slot_start > tests.get('slot1')::timestamptz + interval '1 day'));
select isnt(tests.get('slot1'), '', 'found a free slot two days ahead');

select tests.logout();
select tests.put('reserved_before', (tests.pkg_of('player01@makeaname.dev')).reserved_credits::text);

-- ---------------------------------------------------------------- book
select tests.login_as('player01@makeaname.dev');
select tests.put('s1', public.book_session(tests.get('slot1')::timestamptz, 'key-1')::text);
select isnt(tests.get('s1'), '', 'player books an available slot');
select is(public.book_session(tests.get('slot1')::timestamptz, 'key-1')::text, tests.get('s1'),
  'retrying with the same idempotency key returns the same booking');
select ok(not exists (select 1 from public.get_available_slots(current_date, current_date + 14)
                      where slot_start = tests.get('slot1')::timestamptz),
  'a booked slot is no longer offered');

select tests.logout();
select is((tests.pkg_of('player01@makeaname.dev')).reserved_credits, tests.get('reserved_before')::int + 1,
  'booking reserves exactly one credit (not two, despite the retry)');
select is((select count(*) from public.package_transactions where session_id = tests.get('s1')::uuid and transaction_type = 'reserve')::int,
  1, 'one reserve transaction is recorded');
select is((select count(*) from public.notifications where dedupe_key = 'booking_confirmed:' || tests.get('s1'))::int,
  1, 'booking confirmation notification generated');
select is((select count(*) from public.notifications where dedupe_key = 'coach_new_booking:' || tests.get('s1'))::int,
  1, 'coach is notified of the new booking');

-- ---------------------------------------------------------------- conflicts
select tests.login_as('player05@makeaname.dev');
select throws_ok(format('select public.book_session(%L::timestamptz)', tests.get('slot1')),
  'P0001', 'slot_unavailable', 'another player cannot take a booked slot');
select throws_ok(format('select public.book_session(%L::timestamptz + interval ''7 minutes'')', tests.get('slot1')),
  'P0001', 'slot_unavailable', 'off-grid / overlapping times are rejected');

select tests.login_as('coach@makeaname.dev');
select throws_ok(format('select public.book_session(%L::timestamptz + interval ''30 minutes'', null, %L::uuid)',
                        tests.get('slot1'), '40000000-0000-4000-a000-000000000005'),
  'P0001', 'slot_unavailable', 'even the coach cannot create an overlapping session');

-- ---------------------------------------------------------------- eligibility
select tests.login_as('player06@makeaname.dev');
select throws_ok(format('select public.book_session(%L::timestamptz)', tests.get('slot2')),
  'P0001', 'no_eligible_package', 'expired package blocks new bookings');
select tests.login_as('player12@makeaname.dev');
select throws_ok(format('select public.book_session(%L::timestamptz)', tests.get('slot2')),
  'P0001', 'no_eligible_package', 'pending payment does not allow booking');
select tests.login_as('player07@makeaname.dev');
select throws_ok(format('select public.book_session(%L::timestamptz)', tests.get('slot2')),
  'P0001', 'no_eligible_package', 'player without a package cannot book');
select tests.login_as('player01@makeaname.dev');
select throws_ok(format('select public.book_session(%L::timestamptz, null, %L::uuid)',
                        tests.get('slot2'), '40000000-0000-4000-a000-000000000005'),
  '42501', 'forbidden', 'a player cannot book on behalf of another player');

-- ---------------------------------------------------------------- free cancellation
select is(public.cancel_session(tests.get('s1')::uuid, 'test'), 'canceled', 'cancellation >24h ahead is free');
select is(public.cancel_session(tests.get('s1')::uuid, 'test'), 'canceled', 'repeated cancellation is a no-op');
select tests.logout();
select is((tests.pkg_of('player01@makeaname.dev')).reserved_credits, tests.get('reserved_before')::int,
  'free cancellation releases the reserved credit exactly once');
select is((select count(*) from public.package_transactions where session_id = tests.get('s1')::uuid and transaction_type = 'release')::int,
  1, 'one release transaction is recorded');

-- ---------------------------------------------------------------- late cancellation (deduct policy)
select tests.put('used_before', (tests.pkg_of('player01@makeaname.dev')).used_credits::text);
-- A free hour within the next 24h (coach may book outside the availability grid).
select tests.put('late_slot', (
  select min(t)::text from generate_series(date_trunc('hour', now()) + interval '2 hours',
                                           now() + interval '20 hours', interval '15 minutes') t
  where not exists (select 1 from public.training_sessions s
                    where s.coach_id = '10000000-0000-4000-a000-000000000001'
                      and s.status in ('scheduled', 'pending_approval', 'completed')
                      and tstzrange(s.start_time, s.end_time) && tstzrange(t, t + interval '60 minutes'))));
select tests.login_as('coach@makeaname.dev');
select tests.put('s2', public.book_session(tests.get('late_slot')::timestamptz, null,
                                           '40000000-0000-4000-a000-000000000001'::uuid)::text);
select tests.login_as('player01@makeaname.dev');
select is(public.cancel_session(tests.get('s2')::uuid, 'late'), 'late_canceled', 'cancellation inside 24h is late');
select tests.logout();
select is((tests.pkg_of('player01@makeaname.dev')).used_credits, tests.get('used_before')::int + 1,
  'late cancellation deducts one credit per policy');

-- ---------------------------------------------------------------- completion
select tests.login_as('coach@makeaname.dev');
select tests.put('s3', public.book_session(tests.get('slot2')::timestamptz, null,
                                           '40000000-0000-4000-a000-000000000001'::uuid)::text);
select tests.logout();
select tests.put('used_before', (tests.pkg_of('player01@makeaname.dev')).used_credits::text);
select tests.put('reserved_mid', (tests.pkg_of('player01@makeaname.dev')).reserved_credits::text);
select tests.login_as('coach@makeaname.dev');
select is(public.complete_session(tests.get('s3')::uuid), 'completed', 'coach marks a session completed');
select is(public.complete_session(tests.get('s3')::uuid), 'completed', 'repeated completion is a no-op');
select tests.logout();
select is((tests.pkg_of('player01@makeaname.dev')).used_credits, tests.get('used_before')::int + 1,
  'completion converts the reservation into exactly one used credit');
select is((tests.pkg_of('player01@makeaname.dev')).reserved_credits, tests.get('reserved_mid')::int - 1,
  'completion clears the reservation');

select tests.put('pkg1', (tests.pkg_of('player01@makeaname.dev')).id::text);
-- Status/credits cannot be changed with a direct UPDATE, even by the coach.
select tests.login_as('coach@makeaname.dev');
select throws_ok(format('update public.training_sessions set status = %L where id = %L', 'scheduled', tests.get('s3')),
  '42501', null, 'direct status updates are blocked; only the session functions may change status');
select throws_ok(format('select public.adjust_package_credits(%L::uuid, 1, %L)', tests.get('pkg1'), ''),
  'P0001', 'reason_required', 'manual balance adjustments require a reason');

select * from finish();
rollback;
