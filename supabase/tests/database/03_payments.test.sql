-- Packages & payments: activation only after verified/authorized payment,
-- duplicate webhooks are harmless, history is preserved.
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
select plan(15);

-- player07 has no package. Coach assigns one with payment still pending.
select tests.login_as('coach@makeaname.dev');
select tests.put('pkg', public.assign_package(
  '40000000-0000-4000-a000-000000000007'::uuid, '30000000-0000-4000-a000-000000000002'::uuid,
  false, 'bit', null, null, 'idem-1')::text);
select is(public.assign_package(
  '40000000-0000-4000-a000-000000000007'::uuid, '30000000-0000-4000-a000-000000000002'::uuid,
  false, 'bit', null, null, 'idem-1')::text, tests.get('pkg'), 'assigning with the same idempotency key does not duplicate');

select tests.logout();
select is((select status from public.player_packages where id = tests.get('pkg')::uuid), 'pending_payment',
  'unpaid package stays pending');
select is((select available_credits from public.player_packages where id = tests.get('pkg')::uuid), 4,
  'available credits = total - used - reserved');
select tests.put('pay', (select payment_id::text from public.player_packages where id = tests.get('pkg')::uuid));

select tests.login_as('player07@makeaname.dev');
select lives_ok($$ update public.payments set status = 'paid' $$, 'player update is silently filtered by RLS');
select tests.logout();
select is((select status from public.payments where id = tests.get('pay')::uuid), 'pending',
  'player cannot mark their payment as paid');

select tests.login_as('coach@makeaname.dev');
select is(public.confirm_manual_payment(tests.get('pay')::uuid, 'bit'), true, 'coach confirms a manual payment');
select is(public.confirm_manual_payment(tests.get('pay')::uuid, 'bit'), false, 'confirming twice is a no-op');
select tests.logout();
select is((select status from public.player_packages where id = tests.get('pkg')::uuid), 'active',
  'confirmed payment activates the package');
select is((select count(*) from public.package_transactions where player_package_id = tests.get('pkg')::uuid
           and transaction_type = 'activate')::int, 1, 'package activated exactly once');
select ok((select expires_at > now() + interval '59 days' from public.player_packages where id = tests.get('pkg')::uuid),
  'expiry is set from the template validity');

-- ---------------------------------------------------------------- provider webhook path (service role)
select tests.login_as('player07@makeaname.dev');
select tests.put('pay2', public.request_package_purchase('30000000-0000-4000-a000-000000000003'::uuid, 'mock')::text);
select tests.login_service();
select throws_ok(format('select public.mark_payment_paid(%L::uuid, %L, 1)', tests.get('pay2'), 'tx-1'),
  'P0001', 'payment_amount_mismatch', 'amount mismatch is rejected');
select is(public.mark_payment_paid(tests.get('pay2')::uuid, 'tx-1', 1760), true, 'verified webhook marks payment paid');
select is(public.mark_payment_paid(tests.get('pay2')::uuid, 'tx-1', 1760), false, 'duplicate webhook is harmless');
select is(public.mark_payment_failed(tests.get('pay2')::uuid, 'tx-1'), false, 'a paid payment is never downgraded to failed');
select tests.logout();
select is((select count(*) from public.player_packages where payment_id = tests.get('pay2')::uuid and status = 'active')::int, 1,
  'renewal creates a new active package while history is preserved');

select * from finish();
rollback;
