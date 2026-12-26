-- =============================================================================
-- Transactional business functions.
--
-- Conventions
--   * SECURITY DEFINER + empty search_path; every object is schema-qualified.
--   * Authorization is checked inside each function from auth.uid().
--   * Errors are raised with a stable machine code as the message
--     (e.g. 'slot_unavailable'); the app maps codes to translated text.
--   * Every credit movement writes a package_transactions row; every
--     coach override writes an audit_logs row.
--   * Idempotency: sessions carry credit_state; payments/packages carry status.
--     Repeating an operation is a no-op, never a second deduction.
-- =============================================================================

-- ----------------------------------------------------------------------------- internal helpers
create or replace function private.raise_error(p_code text, p_errcode text default 'P0001')
returns void
language plpgsql
as $$
begin
  raise exception '%', p_code using errcode = p_errcode;
end;
$$;

create or replace function private.audit(
  p_coach_id uuid, p_action text, p_entity_type text, p_entity_id uuid,
  p_previous jsonb default null, p_new jsonb default null)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (coach_id, actor_id, action, entity_type, entity_id, previous_value, new_value)
  values (p_coach_id, auth.uid(), p_action, p_entity_type, p_entity_id, p_previous, p_new);
$$;

-- Notifications store a type + data payload (rendered in the reader's
-- language by the app) and a Hebrew fallback title/message.
create or replace function private.notify(
  p_user_id uuid, p_coach_id uuid, p_type text, p_title text, p_message text,
  p_action_url text default null, p_data jsonb default '{}'::jsonb, p_dedupe_key text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user_id is null then
    return; -- player has not activated an account yet
  end if;
  insert into public.notifications (user_id, coach_id, type, title, message, action_url, data, dedupe_key)
  values (p_user_id, p_coach_id, p_type, p_title, p_message, p_action_url, coalesce(p_data, '{}'::jsonb), p_dedupe_key)
  on conflict (dedupe_key) do nothing;
end;
$$;

create or replace function private.setting_int(p_settings jsonb, p_key text, p_default integer)
returns integer
language sql
immutable
as $$
  select coalesce((p_settings ->> p_key)::integer, p_default)
$$;

create or replace function private.local_label(p_ts timestamptz, p_tz text)
returns text
language sql
stable
as $$
  select to_char(p_ts at time zone p_tz, 'DD.MM.YYYY HH24:MI')
$$;

-- End of the local calendar day, N days from today (inclusive validity).
create or replace function private.local_end_of_day(p_date date, p_tz text)
returns timestamptz
language sql
stable
as $$
  select (p_date::timestamp + interval '23 hours 59 minutes 59 seconds') at time zone p_tz
$$;

-- Re-derive the "completed" state after any credit movement.
create or replace function private.refresh_package_status(p_package_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.player_packages pp
     set status = case
       when pp.status = 'active' and pp.used_credits >= pp.total_credits then 'completed'
       when pp.status = 'completed' and pp.used_credits < pp.total_credits and pp.expires_at > now() then 'active'
       when pp.status = 'completed' and pp.used_credits < pp.total_credits then 'expired'
       else pp.status end
   where pp.id = p_package_id;
end;
$$;

-- ----------------------------------------------------------------------------- availability
-- Generates bookable slots in [p_from, p_to] (local dates in the coach's tz).
-- Handles DST because slot times are built as local timestamps and converted
-- with AT TIME ZONE.
create or replace function private.compute_slots(
  p_coach_id uuid, p_from date, p_to date, p_exclude_session uuid default null)
returns table (slot_start timestamptz, slot_end timestamptz, slot_location_id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_tz       text;
  v_settings jsonb;
  v_dur      interval;
  v_brk      interval;
  v_notice   interval;
  v_adv      interval;
  v_max      integer;
  v_step     interval;
begin
  select c.timezone, c.settings into v_tz, v_settings from public.coaches c where c.id = p_coach_id;
  if v_tz is null or p_to < p_from then
    return;
  end if;
  v_dur    := make_interval(mins => private.setting_int(v_settings, 'session_duration_minutes', 60));
  v_brk    := make_interval(mins => private.setting_int(v_settings, 'break_minutes', 0));
  v_notice := make_interval(hours => private.setting_int(v_settings, 'min_booking_notice_hours', 0));
  v_adv    := make_interval(days => private.setting_int(v_settings, 'max_advance_booking_days', 30));
  v_max    := private.setting_int(v_settings, 'max_sessions_per_day', 100);
  v_step   := v_dur + v_brk;

  return query
  with days as (
    select d::date as day
    from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') as d
  ),
  windows as (
    select (dd.day + r.start_time) at time zone v_tz as ws,
           (dd.day + r.end_time)   at time zone v_tz as we,
           r.location_id as loc,
           dd.day as day
    from days dd
    join public.availability_rules r
      on r.coach_id = p_coach_id
     and r.active
     and r.day_of_week = extract(dow from dd.day)::int
     and (r.valid_from is null or r.valid_from <= dd.day)
     and (r.valid_until is null or r.valid_until >= dd.day)
    union all
    select e.start_time, e.end_time, e.location_id, (e.start_time at time zone v_tz)::date
    from public.availability_exceptions e
    where e.coach_id = p_coach_id
      and e.type = 'extra_availability'
      and (e.start_time at time zone v_tz)::date between p_from and p_to
  ),
  candidates as (
    select w.ws + (n * v_step) as s, w.loc as loc, w.day as day
    from windows w
    cross join lateral generate_series(
      0, greatest(0, floor(extract(epoch from (w.we - w.ws)) / extract(epoch from v_step))::int)) as n
    where w.ws + (n * v_step) + v_dur <= w.we
  ),
  day_counts as (
    select (s.start_time at time zone v_tz)::date as day, count(*) as cnt
    from public.training_sessions s
    where s.coach_id = p_coach_id
      and s.status in ('scheduled', 'pending_approval', 'completed')
      and (p_exclude_session is null or s.id <> p_exclude_session)
      and s.start_time >= (p_from::timestamp at time zone v_tz)
      and s.start_time <  ((p_to + 1)::timestamp at time zone v_tz)
    group by 1
  )
  select distinct on (c.s) c.s, c.s + v_dur, c.loc
  from candidates c
  left join day_counts dc on dc.day = c.day
  where c.s >= now() + v_notice
    and c.s <= now() + v_adv
    and coalesce(dc.cnt, 0) < v_max
    and not exists (
      select 1 from public.availability_exceptions e
      where e.coach_id = p_coach_id
        and e.type <> 'extra_availability'
        and tstzrange(e.start_time, e.end_time, '[)') && tstzrange(c.s, c.s + v_dur, '[)'))
    and not exists (
      select 1 from public.training_sessions s
      where s.coach_id = p_coach_id
        and s.status in ('scheduled', 'pending_approval', 'completed')
        and (p_exclude_session is null or s.id <> p_exclude_session)
        and tstzrange(s.start_time - v_brk, s.end_time + v_brk, '[)') && tstzrange(c.s, c.s + v_dur, '[)'))
  order by c.s;
end;
$$;

-- Public wrapper: a player sees their own coach's free slots (times only,
-- never other players' names); a coach sees their own.
create or replace function public.get_available_slots(p_from date, p_to date)
returns table (slot_start timestamptz, slot_end timestamptz, location_id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_coach_id uuid := coalesce(private.current_coach_id(), private.current_player_coach_id());
begin
  if v_coach_id is null then
    perform private.raise_error('forbidden', '42501');
  end if;
  if p_to - p_from > 62 then
    perform private.raise_error('range_too_large');
  end if;
  return query select cs.slot_start, cs.slot_end, cs.slot_location_id
               from private.compute_slots(v_coach_id, p_from, p_to) cs;
end;
$$;

-- ----------------------------------------------------------------------------- packages
create or replace function private.activate_package(p_package_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pkg public.player_packages;
  v_tz  text;
  v_user uuid;
  v_expires timestamptz;
begin
  select * into v_pkg from public.player_packages where id = p_package_id for update;
  if not found then
    perform private.raise_error('package_not_found', 'P0002');
  end if;
  if v_pkg.status <> 'pending_payment' then
    return false; -- already activated (or canceled): never activate twice
  end if;
  select c.timezone into v_tz from public.coaches c where c.id = v_pkg.coach_id;
  v_expires := private.local_end_of_day((now() at time zone v_tz)::date + v_pkg.validity_days, v_tz);

  update public.player_packages
     set status = 'active', activated_at = now(), expires_at = v_expires
   where id = p_package_id;

  insert into public.package_transactions (player_package_id, transaction_type, credit_amount, reason, created_by)
  values (p_package_id, 'activate', 0, null, auth.uid());

  select p.user_id into v_user from public.players p where p.id = v_pkg.player_id;
  perform private.notify(v_user, v_pkg.coach_id, 'package_activated',
    'החבילה שלך הופעלה',
    format('החבילה "%s" פעילה. אפשר לקבוע אימונים דרך האזור האישי.', v_pkg.name),
    '/player/packages', jsonb_build_object('package_id', p_package_id, 'package_name', v_pkg.name),
    'package_activated:' || p_package_id);
  return true;
end;
$$;

-- Coach assigns a package to a player, optionally recording a manual payment.
create or replace function public.assign_package(
  p_player_id uuid,
  p_template_id uuid,
  p_mark_paid boolean default false,
  p_method text default 'cash',
  p_amount numeric default null,
  p_notes text default null,
  p_idempotency_key text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coach_id uuid := private.current_coach_id();
  v_tpl public.package_templates;
  v_payment_id uuid;
  v_package_id uuid;
begin
  if v_coach_id is null then
    perform private.raise_error('forbidden', '42501');
  end if;
  if not exists (select 1 from public.players where id = p_player_id and coach_id = v_coach_id) then
    perform private.raise_error('player_not_found', 'P0002');
  end if;
  select * into v_tpl from public.package_templates where id = p_template_id and coach_id = v_coach_id;
  if not found then
    perform private.raise_error('template_not_found', 'P0002');
  end if;
  if p_method not in ('credit_card', 'cash', 'bank_transfer', 'bit', 'other') then
    perform private.raise_error('invalid_payment_method');
  end if;

  if p_idempotency_key is not null then
    select pp.id into v_package_id
      from public.payments pay join public.player_packages pp on pp.payment_id = pay.id
     where pay.idempotency_key = p_idempotency_key and pay.coach_id = v_coach_id;
    if found then
      return v_package_id;
    end if;
  end if;

  insert into public.payments (coach_id, player_id, amount, method, provider, status, paid_at, notes, idempotency_key, recorded_by)
  values (v_coach_id, p_player_id, coalesce(p_amount, v_tpl.price), p_method, 'manual',
          case when p_mark_paid then 'paid' else 'pending' end,
          case when p_mark_paid then now() end, p_notes, p_idempotency_key, auth.uid())
  returning id into v_payment_id;

  insert into public.player_packages (coach_id, player_id, package_template_id, name, price, training_type,
                                      total_credits, validity_days, status, payment_id)
  values (v_coach_id, p_player_id, v_tpl.id, v_tpl.name, v_tpl.price, v_tpl.training_type,
          v_tpl.session_count, v_tpl.validity_days, 'pending_payment', v_payment_id)
  returning id into v_package_id;

  insert into public.package_transactions (player_package_id, transaction_type, credit_amount, reason, created_by)
  values (v_package_id, 'grant', v_tpl.session_count, 'package_assigned', auth.uid());

  if p_mark_paid then
    perform private.activate_package(v_package_id);
  end if;

  perform private.audit(v_coach_id, 'package.assign', 'player_package', v_package_id, null,
    jsonb_build_object('template_id', v_tpl.id, 'paid', p_mark_paid, 'payment_id', v_payment_id));
  return v_package_id;
end;
$$;

-- Coach confirms a pending payment received outside the app (cash, Bit, transfer...).
create or replace function public.confirm_manual_payment(p_payment_id uuid, p_method text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coach_id uuid := private.current_coach_id();
  v_pay public.payments;
  v_pkg_id uuid;
begin
  select * into v_pay from public.payments where id = p_payment_id for update;
  if not found or v_pay.coach_id is distinct from v_coach_id then
    perform private.raise_error('payment_not_found', 'P0002');
  end if;
  if v_pay.status = 'paid' then
    return false;
  end if;
  if v_pay.status <> 'pending' then
    perform private.raise_error('payment_not_pending');
  end if;
  if p_method is not null and p_method not in ('credit_card', 'cash', 'bank_transfer', 'bit', 'other') then
    perform private.raise_error('invalid_payment_method');
  end if;

  update public.payments
     set status = 'paid', paid_at = now(), method = coalesce(p_method, method), provider = 'manual', recorded_by = auth.uid()
   where id = p_payment_id;

  for v_pkg_id in select id from public.player_packages where payment_id = p_payment_id loop
    perform private.activate_package(v_pkg_id);
  end loop;

  perform private.audit(v_coach_id, 'payment.confirm_manual', 'payment', p_payment_id,
    jsonb_build_object('status', v_pay.status), jsonb_build_object('status', 'paid', 'method', coalesce(p_method, v_pay.method)));
  return true;
end;
$$;

-- Player starts a renewal: creates a pending payment + pending package.
-- The server then creates a hosted checkout with the payment provider.
create or replace function public.request_package_purchase(p_template_id uuid, p_provider text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_player public.players;
  v_tpl public.package_templates;
  v_payment_id uuid;
begin
  select * into v_player from public.players where user_id = auth.uid() and status in ('active', 'invited');
  if not found then
    perform private.raise_error('forbidden', '42501');
  end if;
  if p_provider not in ('grow', 'mock') then
    perform private.raise_error('invalid_provider');
  end if;
  select * into v_tpl from public.package_templates
   where id = p_template_id and coach_id = v_player.coach_id and status = 'active';
  if not found then
    perform private.raise_error('template_not_found', 'P0002');
  end if;

  insert into public.payments (coach_id, player_id, amount, method, provider, status)
  values (v_player.coach_id, v_player.id, v_tpl.price, 'credit_card', p_provider, 'pending')
  returning id into v_payment_id;

  insert into public.player_packages (coach_id, player_id, package_template_id, name, price, training_type,
                                      total_credits, validity_days, status, payment_id)
  values (v_player.coach_id, v_player.id, v_tpl.id, v_tpl.name, v_tpl.price, v_tpl.training_type,
          v_tpl.session_count, v_tpl.validity_days, 'pending_payment', v_payment_id);

  return v_payment_id;
end;
$$;

-- Called ONLY by the server after verifying a provider webhook (service role).
-- Duplicate webhooks are harmless: the second call returns false.
create or replace function public.mark_payment_paid(p_payment_id uuid, p_provider_transaction_id text, p_amount numeric)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pay public.payments;
  v_pkg public.player_packages;
  v_coach_user uuid;
  v_player_name text;
begin
  select * into v_pay from public.payments where id = p_payment_id for update;
  if not found then
    perform private.raise_error('payment_not_found', 'P0002');
  end if;
  if v_pay.status = 'paid' then
    return false;
  end if;
  if v_pay.status not in ('pending', 'failed') then
    perform private.raise_error('payment_not_pending');
  end if;
  if p_amount is distinct from v_pay.amount then
    perform private.raise_error('payment_amount_mismatch');
  end if;

  update public.payments
     set status = 'paid', paid_at = now(), provider_transaction_id = p_provider_transaction_id
   where id = p_payment_id;

  for v_pkg in select * from public.player_packages where payment_id = p_payment_id loop
    perform private.activate_package(v_pkg.id);
  end loop;

  select c.user_id into v_coach_user from public.coaches c where c.id = v_pay.coach_id;
  select p.first_name || ' ' || p.last_name into v_player_name from public.players p where p.id = v_pay.player_id;
  perform private.notify(v_coach_user, v_pay.coach_id, 'payment_received',
    'התקבל תשלום', format('%s שילם/ה %s ₪', v_player_name, v_pay.amount),
    '/coach/payments', jsonb_build_object('payment_id', p_payment_id, 'player_name', v_player_name, 'amount', v_pay.amount),
    'payment_received:' || p_payment_id);
  return true;
end;
$$;

create or replace function public.mark_payment_failed(p_payment_id uuid, p_provider_transaction_id text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pay public.payments;
  v_user uuid;
begin
  select * into v_pay from public.payments where id = p_payment_id for update;
  if not found then
    perform private.raise_error('payment_not_found', 'P0002');
  end if;
  if v_pay.status <> 'pending' then
    return false; -- never downgrade a paid payment
  end if;
  update public.payments
     set status = 'failed', provider_transaction_id = coalesce(p_provider_transaction_id, provider_transaction_id)
   where id = p_payment_id;
  select p.user_id into v_user from public.players p where p.id = v_pay.player_id;
  perform private.notify(v_user, v_pay.coach_id, 'payment_failed', 'התשלום לא הושלם',
    'התשלום נכשל. אפשר לנסות שוב דרך האזור האישי.', '/player/packages',
    jsonb_build_object('payment_id', p_payment_id), 'payment_failed:' || p_payment_id);
  return true;
end;
$$;

create or replace function public.adjust_package_credits(p_package_id uuid, p_delta integer, p_reason text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coach_id uuid := private.current_coach_id();
  v_pkg public.player_packages;
  v_new_total integer;
begin
  if p_reason is null or length(trim(p_reason)) = 0 then
    perform private.raise_error('reason_required');
  end if;
  if p_delta = 0 then
    perform private.raise_error('invalid_amount');
  end if;
  select * into v_pkg from public.player_packages where id = p_package_id for update;
  if not found or v_pkg.coach_id is distinct from v_coach_id then
    perform private.raise_error('package_not_found', 'P0002');
  end if;
  v_new_total := v_pkg.total_credits + p_delta;
  if v_new_total < v_pkg.used_credits + v_pkg.reserved_credits then
    perform private.raise_error('credits_below_committed');
  end if;

  update public.player_packages set total_credits = v_new_total where id = p_package_id;
  insert into public.package_transactions (player_package_id, transaction_type, credit_amount, reason, created_by)
  values (p_package_id, 'adjust', p_delta, p_reason, auth.uid());
  perform private.refresh_package_status(p_package_id);
  perform private.audit(v_coach_id, 'package.adjust_credits', 'player_package', p_package_id,
    jsonb_build_object('total_credits', v_pkg.total_credits),
    jsonb_build_object('total_credits', v_new_total, 'reason', p_reason));
  return v_new_total - v_pkg.used_credits - v_pkg.reserved_credits;
end;
$$;

create or replace function public.extend_package(p_package_id uuid, p_new_expiry date, p_reason text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coach_id uuid := private.current_coach_id();
  v_pkg public.player_packages;
  v_tz text;
  v_expires timestamptz;
begin
  if p_reason is null or length(trim(p_reason)) = 0 then
    perform private.raise_error('reason_required');
  end if;
  select * into v_pkg from public.player_packages where id = p_package_id for update;
  if not found or v_pkg.coach_id is distinct from v_coach_id then
    perform private.raise_error('package_not_found', 'P0002');
  end if;
  if v_pkg.status not in ('active', 'expired', 'frozen') then
    perform private.raise_error('package_not_extendable');
  end if;
  select c.timezone into v_tz from public.coaches c where c.id = v_coach_id;
  v_expires := private.local_end_of_day(p_new_expiry, v_tz);
  if v_expires <= now() then
    perform private.raise_error('expiry_in_past');
  end if;

  update public.player_packages
     set expires_at = v_expires,
         status = case when status = 'expired'
                         then case when used_credits >= total_credits then 'completed' else 'active' end
                       else status end
   where id = p_package_id;
  insert into public.package_transactions (player_package_id, transaction_type, credit_amount, reason, metadata, created_by)
  values (p_package_id, 'extend', 0, p_reason,
          jsonb_build_object('previous_expires_at', v_pkg.expires_at, 'new_expires_at', v_expires), auth.uid());
  perform private.audit(v_coach_id, 'package.extend', 'player_package', p_package_id,
    jsonb_build_object('expires_at', v_pkg.expires_at, 'status', v_pkg.status),
    jsonb_build_object('expires_at', v_expires, 'reason', p_reason));
  return v_expires;
end;
$$;

create or replace function public.set_package_frozen(p_package_id uuid, p_frozen boolean, p_reason text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coach_id uuid := private.current_coach_id();
  v_pkg public.player_packages;
  v_new_status text;
begin
  if p_reason is null or length(trim(p_reason)) = 0 then
    perform private.raise_error('reason_required');
  end if;
  select * into v_pkg from public.player_packages where id = p_package_id for update;
  if not found or v_pkg.coach_id is distinct from v_coach_id then
    perform private.raise_error('package_not_found', 'P0002');
  end if;
  if p_frozen and v_pkg.status = 'active' then
    if v_pkg.reserved_credits > 0 then
      perform private.raise_error('package_has_booked_sessions');
    end if;
    v_new_status := 'frozen';
  elsif not p_frozen and v_pkg.status = 'frozen' then
    v_new_status := case when v_pkg.expires_at > now() then 'active' else 'expired' end;
  else
    return v_pkg.status;
  end if;
  update public.player_packages set status = v_new_status where id = p_package_id;
  perform private.audit(v_coach_id, case when p_frozen then 'package.freeze' else 'package.unfreeze' end,
    'player_package', p_package_id, jsonb_build_object('status', v_pkg.status),
    jsonb_build_object('status', v_new_status, 'reason', p_reason));
  return v_new_status;
end;
$$;

create or replace function public.cancel_package(p_package_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coach_id uuid := private.current_coach_id();
  v_pkg public.player_packages;
begin
  if p_reason is null or length(trim(p_reason)) = 0 then
    perform private.raise_error('reason_required');
  end if;
  select * into v_pkg from public.player_packages where id = p_package_id for update;
  if not found or v_pkg.coach_id is distinct from v_coach_id then
    perform private.raise_error('package_not_found', 'P0002');
  end if;
  if v_pkg.reserved_credits > 0 then
    perform private.raise_error('package_has_booked_sessions');
  end if;
  if v_pkg.status = 'canceled' then
    return;
  end if;
  update public.player_packages set status = 'canceled' where id = p_package_id;
  insert into public.package_transactions (player_package_id, transaction_type, credit_amount, reason, created_by)
  values (p_package_id, 'cancel', 0, p_reason, auth.uid());
  perform private.audit(v_coach_id, 'package.cancel', 'player_package', p_package_id,
    jsonb_build_object('status', v_pkg.status), jsonb_build_object('status', 'canceled', 'reason', p_reason));
end;
$$;

-- ----------------------------------------------------------------------------- sessions
create or replace function public.book_session(
  p_start_time timestamptz,
  p_idempotency_key text default null,
  p_player_id uuid default null,
  p_location_id uuid default null,
  p_end_time timestamptz default null,
  p_plan text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid        uuid := auth.uid();
  v_coach_id   uuid := private.current_coach_id();
  v_is_coach   boolean := v_coach_id is not null;
  v_player     public.players;
  v_tz         text;
  v_settings   jsonb;
  v_coach_user uuid;
  v_end        timestamptz;
  v_loc        uuid;
  v_pkg        public.player_packages;
  v_session_id uuid;
  v_label      text;
begin
  if v_uid is null then
    perform private.raise_error('not_authenticated', '28000');
  end if;

  if v_is_coach then
    if p_player_id is null then
      perform private.raise_error('player_required');
    end if;
    select * into v_player from public.players where id = p_player_id and coach_id = v_coach_id;
    if not found then
      perform private.raise_error('player_not_found', 'P0002');
    end if;
  else
    select * into v_player from public.players where user_id = v_uid;
    if not found or (p_player_id is not null and p_player_id <> v_player.id) then
      perform private.raise_error('forbidden', '42501');
    end if;
    v_coach_id := v_player.coach_id;
  end if;
  if v_player.status not in ('active', 'invited') then
    perform private.raise_error('player_inactive');
  end if;

  -- Idempotent retry: same key returns the existing booking.
  if p_idempotency_key is not null then
    select id into v_session_id from public.training_sessions
     where player_id = v_player.id and idempotency_key = p_idempotency_key;
    if found then
      return v_session_id;
    end if;
  end if;

  -- Serialize bookings per coach: concurrent requests wait here, then
  -- re-check availability against committed data.
  select c.timezone, c.settings, c.user_id into v_tz, v_settings, v_coach_user
    from public.coaches c where c.id = v_coach_id for update;

  if v_is_coach then
    v_end := coalesce(p_end_time,
                      p_start_time + make_interval(mins => private.setting_int(v_settings, 'session_duration_minutes', 60)));
    v_loc := p_location_id;
  else
    select cs.slot_end, cs.slot_location_id into v_end, v_loc
      from private.compute_slots(v_coach_id, (p_start_time at time zone v_tz)::date,
                                 (p_start_time at time zone v_tz)::date) cs
     where cs.slot_start = p_start_time;
    if not found then
      perform private.raise_error('slot_unavailable');
    end if;
    if p_location_id is not null then
      v_loc := p_location_id;
    end if;
  end if;

  if v_end <= p_start_time then
    perform private.raise_error('invalid_time_range');
  end if;
  if v_loc is not null and not exists (
       select 1 from public.training_locations l where l.id = v_loc and l.coach_id = v_coach_id and l.active) then
    perform private.raise_error('location_not_found', 'P0002');
  end if;
  if v_loc is null then
    select l.id into v_loc from public.training_locations l where l.coach_id = v_coach_id and l.is_default and l.active;
  end if;

  -- Earliest-expiring eligible package that is still valid when the session ends.
  select * into v_pkg from public.player_packages
   where player_id = v_player.id
     and status = 'active'
     and available_credits > 0
     and expires_at >= v_end
   order by expires_at asc, created_at asc
   limit 1
   for update;
  if not found then
    perform private.raise_error('no_eligible_package');
  end if;

  begin
    insert into public.training_sessions (coach_id, player_id, player_package_id, location_id, start_time, end_time,
                                          training_type, status, credit_state, plan, idempotency_key, created_by)
    values (v_coach_id, v_player.id, v_pkg.id, v_loc, p_start_time, v_end,
            v_pkg.training_type, 'scheduled', 'reserved', p_plan, p_idempotency_key, v_uid)
    returning id into v_session_id;
  exception
    when exclusion_violation then
      perform private.raise_error('slot_unavailable');
    when unique_violation then
      select id into v_session_id from public.training_sessions
       where player_id = v_player.id and idempotency_key = p_idempotency_key;
      return v_session_id;
  end;

  update public.player_packages set reserved_credits = reserved_credits + 1 where id = v_pkg.id;
  insert into public.package_transactions (player_package_id, session_id, transaction_type, credit_amount, created_by)
  values (v_pkg.id, v_session_id, 'reserve', 1, v_uid);

  v_label := private.local_label(p_start_time, v_tz);
  perform private.notify(v_player.user_id, v_coach_id, 'booking_confirmed', 'האימון נקבע',
    format('נקבע לך אימון ב-%s.', v_label), '/player/calendar',
    jsonb_build_object('session_id', v_session_id, 'start_time', p_start_time),
    'booking_confirmed:' || v_session_id);
  if not v_is_coach then
    perform private.notify(v_coach_user, v_coach_id, 'coach_new_booking', 'אימון חדש נקבע',
      format('%s %s קבע/ה אימון ב-%s.', v_player.first_name, v_player.last_name, v_label), '/coach/calendar',
      jsonb_build_object('session_id', v_session_id, 'start_time', p_start_time,
                         'player_name', v_player.first_name || ' ' || v_player.last_name),
      'coach_new_booking:' || v_session_id);
  end if;
  return v_session_id;
end;
$$;

-- Moves the reserved credit of a session to its final state (idempotent).
create or replace function private.settle_session_credit(p_session_id uuid, p_consume boolean, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_s public.training_sessions;
begin
  select * into v_s from public.training_sessions where id = p_session_id for update;
  if v_s.credit_state <> 'reserved' then
    return; -- already settled: never deduct twice
  end if;
  perform 1 from public.player_packages where id = v_s.player_package_id for update;
  if p_consume then
    update public.player_packages
       set reserved_credits = reserved_credits - 1, used_credits = used_credits + 1
     where id = v_s.player_package_id;
    update public.training_sessions set credit_state = 'consumed' where id = p_session_id;
  else
    update public.player_packages set reserved_credits = reserved_credits - 1 where id = v_s.player_package_id;
    update public.training_sessions set credit_state = 'released' where id = p_session_id;
  end if;
  insert into public.package_transactions (player_package_id, session_id, transaction_type, credit_amount, reason, created_by)
  values (v_s.player_package_id, p_session_id,
          case when p_consume then coalesce(nullif(p_reason, ''), 'consume') else 'release' end,
          case when p_consume then -1 else 1 end, null, auth.uid());
  perform private.refresh_package_status(v_s.player_package_id);
end;
$$;

create or replace function public.cancel_session(p_session_id uuid, p_reason text default null, p_charge boolean default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_s          public.training_sessions;
  v_coach_id   uuid := private.current_coach_id();
  v_is_coach   boolean;
  v_tz         text;
  v_settings   jsonb;
  v_coach_user uuid;
  v_player     public.players;
  v_late       boolean;
  v_charge     boolean;
  v_status     text;
begin
  select * into v_s from public.training_sessions where id = p_session_id for update;
  if not found then
    perform private.raise_error('session_not_found', 'P0002');
  end if;
  v_is_coach := v_coach_id is not null and v_coach_id = v_s.coach_id;
  if not v_is_coach and v_s.player_id is distinct from private.current_player_id() then
    perform private.raise_error('session_not_found', 'P0002');
  end if;
  if v_s.status in ('canceled', 'late_canceled') then
    return v_s.status; -- idempotent
  end if;
  if v_s.status not in ('scheduled', 'pending_approval') then
    perform private.raise_error('session_not_cancelable');
  end if;
  if not v_is_coach and v_s.status = 'pending_approval' then
    return v_s.status;
  end if;
  if not v_is_coach and v_s.start_time <= now() then
    perform private.raise_error('session_already_started');
  end if;

  select c.timezone, c.settings, c.user_id into v_tz, v_settings, v_coach_user
    from public.coaches c where c.id = v_s.coach_id;
  select * into v_player from public.players where id = v_s.player_id;
  v_late := v_s.start_time - now() < make_interval(hours => private.setting_int(v_settings, 'cancellation_window_hours', 24));

  if v_is_coach then
    v_charge := coalesce(p_charge, false);
  elsif not v_late then
    v_charge := false;
  elsif coalesce(v_settings ->> 'late_cancellation_policy', 'deduct') = 'approval' then
    update public.training_sessions
       set status = 'pending_approval', cancellation_reason = p_reason, canceled_by = auth.uid()
     where id = p_session_id;
    perform private.notify(v_coach_user, v_s.coach_id, 'coach_cancellation_request', 'בקשת ביטול מאוחר',
      format('%s %s ביקש/ה לבטל את האימון ב-%s.', v_player.first_name, v_player.last_name,
             private.local_label(v_s.start_time, v_tz)),
      '/coach/calendar', jsonb_build_object('session_id', p_session_id, 'start_time', v_s.start_time,
                                            'player_name', v_player.first_name || ' ' || v_player.last_name),
      'coach_cancellation_request:' || p_session_id);
    return 'pending_approval';
  else
    v_charge := true;
  end if;

  v_status := case when v_charge then 'late_canceled' else 'canceled' end;
  perform private.settle_session_credit(p_session_id, v_charge, 'late_cancel_deduct');
  update public.training_sessions
     set status = v_status, cancellation_reason = coalesce(p_reason, cancellation_reason),
         canceled_at = now(), canceled_by = auth.uid()
   where id = p_session_id;

  if v_is_coach then
    perform private.notify(v_player.user_id, v_s.coach_id, 'session_canceled', 'האימון בוטל',
      format('האימון ב-%s בוטל.', private.local_label(v_s.start_time, v_tz)), '/player/calendar',
      jsonb_build_object('session_id', p_session_id, 'start_time', v_s.start_time, 'charged', v_charge),
      'session_canceled:' || p_session_id);
    perform private.audit(v_s.coach_id, 'session.cancel', 'training_session', p_session_id,
      jsonb_build_object('status', v_s.status), jsonb_build_object('status', v_status, 'charged', v_charge, 'reason', p_reason));
  else
    perform private.notify(v_coach_user, v_s.coach_id, 'coach_session_canceled', 'אימון בוטל',
      format('%s %s ביטל/ה את האימון ב-%s.', v_player.first_name, v_player.last_name,
             private.local_label(v_s.start_time, v_tz)), '/coach/calendar',
      jsonb_build_object('session_id', p_session_id, 'start_time', v_s.start_time, 'charged', v_charge,
                         'player_name', v_player.first_name || ' ' || v_player.last_name),
      'coach_session_canceled:' || p_session_id);
  end if;
  return v_status;
end;
$$;

create or replace function public.complete_session(p_session_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coach_id uuid := private.current_coach_id();
  v_s public.training_sessions;
begin
  select * into v_s from public.training_sessions where id = p_session_id for update;
  if not found or v_s.coach_id is distinct from v_coach_id then
    perform private.raise_error('session_not_found', 'P0002');
  end if;
  if v_s.status = 'completed' then
    return 'completed'; -- repeated request: no additional deduction
  end if;
  if v_s.status not in ('scheduled', 'pending_approval') then
    perform private.raise_error('session_not_completable');
  end if;
  perform private.settle_session_credit(p_session_id, true, 'consume');
  update public.training_sessions set status = 'completed', completed_at = now() where id = p_session_id;
  return 'completed';
end;
$$;

create or replace function public.mark_no_show(p_session_id uuid, p_charge boolean default true)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coach_id uuid := private.current_coach_id();
  v_s public.training_sessions;
begin
  select * into v_s from public.training_sessions where id = p_session_id for update;
  if not found or v_s.coach_id is distinct from v_coach_id then
    perform private.raise_error('session_not_found', 'P0002');
  end if;
  if v_s.status = 'no_show' then
    return 'no_show';
  end if;
  if v_s.status not in ('scheduled', 'pending_approval') then
    perform private.raise_error('session_not_completable');
  end if;
  perform private.settle_session_credit(p_session_id, p_charge, 'consume');
  update public.training_sessions set status = 'no_show', completed_at = now() where id = p_session_id;
  perform private.audit(v_coach_id, 'session.no_show', 'training_session', p_session_id,
    jsonb_build_object('status', v_s.status), jsonb_build_object('status', 'no_show', 'charged', p_charge));
  return 'no_show';
end;
$$;

-- Authorized reversal of a completion / no-show: the consumed credit goes
-- back to reserved. Requires a reason; always audited.
create or replace function public.reopen_session(p_session_id uuid, p_reason text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coach_id uuid := private.current_coach_id();
  v_s public.training_sessions;
begin
  if p_reason is null or length(trim(p_reason)) = 0 then
    perform private.raise_error('reason_required');
  end if;
  select * into v_s from public.training_sessions where id = p_session_id for update;
  if not found or v_s.coach_id is distinct from v_coach_id then
    perform private.raise_error('session_not_found', 'P0002');
  end if;
  if v_s.status not in ('completed', 'no_show') then
    perform private.raise_error('session_not_reopenable');
  end if;
  if v_s.credit_state = 'consumed' then
    perform 1 from public.player_packages where id = v_s.player_package_id for update;
    update public.player_packages
       set used_credits = used_credits - 1, reserved_credits = reserved_credits + 1
     where id = v_s.player_package_id;
    insert into public.package_transactions (player_package_id, session_id, transaction_type, credit_amount, reason, created_by)
    values (v_s.player_package_id, p_session_id, 'unconsume', 1, p_reason, auth.uid());
    perform private.refresh_package_status(v_s.player_package_id);
  end if;
  update public.training_sessions
     set status = 'scheduled', completed_at = null,
         credit_state = case when credit_state = 'consumed' then 'reserved' else credit_state end
   where id = p_session_id;
  perform private.audit(v_coach_id, 'session.reopen', 'training_session', p_session_id,
    jsonb_build_object('status', v_s.status, 'credit_state', v_s.credit_state),
    jsonb_build_object('status', 'scheduled', 'reason', p_reason));
  return 'scheduled';
end;
$$;

-- Coach resolves a late-cancellation request (policy = 'approval').
create or replace function public.resolve_cancellation_request(p_session_id uuid, p_charge boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coach_id uuid := private.current_coach_id();
  v_s public.training_sessions;
  v_status text;
  v_user uuid;
  v_tz text;
begin
  select * into v_s from public.training_sessions where id = p_session_id for update;
  if not found or v_s.coach_id is distinct from v_coach_id then
    perform private.raise_error('session_not_found', 'P0002');
  end if;
  if v_s.status <> 'pending_approval' then
    return v_s.status;
  end if;
  v_status := case when p_charge then 'late_canceled' else 'canceled' end;
  perform private.settle_session_credit(p_session_id, p_charge, 'late_cancel_deduct');
  update public.training_sessions set status = v_status, canceled_at = now() where id = p_session_id;
  select p.user_id into v_user from public.players p where p.id = v_s.player_id;
  select c.timezone into v_tz from public.coaches c where c.id = v_coach_id;
  perform private.notify(v_user, v_coach_id, 'session_canceled', 'האימון בוטל',
    format('האימון ב-%s בוטל.', private.local_label(v_s.start_time, v_tz)), '/player/calendar',
    jsonb_build_object('session_id', p_session_id, 'start_time', v_s.start_time, 'charged', p_charge),
    'session_canceled:' || p_session_id);
  perform private.audit(v_coach_id, 'session.resolve_cancellation', 'training_session', p_session_id,
    jsonb_build_object('status', 'pending_approval'), jsonb_build_object('status', v_status, 'charged', p_charge));
  return v_status;
end;
$$;

create or replace function public.reschedule_session(
  p_session_id uuid, p_new_start timestamptz, p_new_end timestamptz default null, p_location_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coach_id   uuid := private.current_coach_id();
  v_is_coach   boolean;
  v_s          public.training_sessions;
  v_tz         text;
  v_settings   jsonb;
  v_coach_user uuid;
  v_end        timestamptz;
  v_loc        uuid;
  v_player     public.players;
begin
  select * into v_s from public.training_sessions where id = p_session_id;
  if not found then
    perform private.raise_error('session_not_found', 'P0002');
  end if;
  v_is_coach := v_coach_id is not null and v_coach_id = v_s.coach_id;
  if not v_is_coach and v_s.player_id is distinct from private.current_player_id() then
    perform private.raise_error('session_not_found', 'P0002');
  end if;

  -- Same lock order as book_session: coach row first, then the session.
  select c.timezone, c.settings, c.user_id into v_tz, v_settings, v_coach_user
    from public.coaches c where c.id = v_s.coach_id for update;
  select * into v_s from public.training_sessions where id = p_session_id for update;

  if v_s.status <> 'scheduled' then
    perform private.raise_error('session_not_reschedulable');
  end if;

  if v_is_coach then
    v_end := coalesce(p_new_end, p_new_start + (v_s.end_time - v_s.start_time));
    v_loc := coalesce(p_location_id, v_s.location_id);
  else
    if v_s.start_time - now() < make_interval(hours => private.setting_int(v_settings, 'cancellation_window_hours', 24)) then
      perform private.raise_error('reschedule_window_passed');
    end if;
    select cs.slot_end, coalesce(p_location_id, cs.slot_location_id, v_s.location_id) into v_end, v_loc
      from private.compute_slots(v_s.coach_id, (p_new_start at time zone v_tz)::date,
                                 (p_new_start at time zone v_tz)::date, p_session_id) cs
     where cs.slot_start = p_new_start;
    if not found then
      perform private.raise_error('slot_unavailable');
    end if;
  end if;
  if v_end <= p_new_start then
    perform private.raise_error('invalid_time_range');
  end if;
  if v_s.player_package_id is not null and exists (
       select 1 from public.player_packages pp where pp.id = v_s.player_package_id and pp.expires_at < v_end) then
    perform private.raise_error('package_expires_before_session');
  end if;

  begin
    update public.training_sessions
       set start_time = p_new_start, end_time = v_end, location_id = v_loc
     where id = p_session_id;
  exception when exclusion_violation then
    perform private.raise_error('slot_unavailable');
  end;

  select * into v_player from public.players where id = v_s.player_id;
  if v_is_coach then
    perform private.notify(v_player.user_id, v_s.coach_id, 'session_rescheduled', 'מועד האימון שונה',
      format('האימון הועבר ל-%s.', private.local_label(p_new_start, v_tz)), '/player/calendar',
      jsonb_build_object('session_id', p_session_id, 'start_time', p_new_start, 'previous_start_time', v_s.start_time),
      'session_rescheduled:' || p_session_id || ':' || extract(epoch from p_new_start)::bigint);
    perform private.audit(v_s.coach_id, 'session.reschedule', 'training_session', p_session_id,
      jsonb_build_object('start_time', v_s.start_time, 'end_time', v_s.end_time),
      jsonb_build_object('start_time', p_new_start, 'end_time', v_end));
  else
    perform private.notify(v_coach_user, v_s.coach_id, 'coach_session_rescheduled', 'אימון הוזז',
      format('%s %s העביר/ה אימון ל-%s.', v_player.first_name, v_player.last_name, private.local_label(p_new_start, v_tz)),
      '/coach/calendar',
      jsonb_build_object('session_id', p_session_id, 'start_time', p_new_start, 'previous_start_time', v_s.start_time,
                         'player_name', v_player.first_name || ' ' || v_player.last_name),
      'coach_session_rescheduled:' || p_session_id || ':' || extract(epoch from p_new_start)::bigint);
  end if;
  return p_session_id;
end;
$$;

-- ----------------------------------------------------------------------------- player self-service
create or replace function public.update_my_player_profile(
  p_phone text default null, p_promo_opt_in boolean default null, p_last_minute_opt_in boolean default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_player_id uuid := private.current_player_id();
begin
  if v_player_id is null then
    perform private.raise_error('forbidden', '42501');
  end if;
  if p_phone is not null and p_phone !~ '^[0-9+\-\s()]{7,20}$' then
    perform private.raise_error('invalid_phone');
  end if;
  update public.players
     set phone = coalesce(p_phone, phone),
         promo_opt_in = coalesce(p_promo_opt_in, promo_opt_in),
         last_minute_opt_in = coalesce(p_last_minute_opt_in, last_minute_opt_in)
   where id = v_player_id;
end;
$$;

create or replace function public.mark_content_progress(p_content_id uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_player public.players;
  v_content public.educational_content;
begin
  select * into v_player from public.players where id = private.current_player_id();
  if not found then
    perform private.raise_error('forbidden', '42501');
  end if;
  if p_action not in ('opened', 'completed') then
    perform private.raise_error('invalid_action');
  end if;
  select * into v_content from public.educational_content
   where id = p_content_id and coach_id = v_player.coach_id and visibility <> 'draft';
  if not found then
    perform private.raise_error('content_not_found', 'P0002');
  end if;
  if v_content.visibility <> 'all_active' and not exists (
       select 1 from public.content_assignments where content_id = p_content_id and player_id = v_player.id) then
    perform private.raise_error('content_not_found', 'P0002');
  end if;

  insert into public.content_assignments (content_id, player_id, opened_at, completed_at)
  values (p_content_id, v_player.id, now(), case when p_action = 'completed' then now() end)
  on conflict (content_id, player_id) do update
    set opened_at = coalesce(public.content_assignments.opened_at, now()),
        completed_at = case when p_action = 'completed'
                            then coalesce(public.content_assignments.completed_at, now())
                            else public.content_assignments.completed_at end;
end;
$$;

-- ----------------------------------------------------------------------------- scheduled maintenance
-- Idempotent; safe to run repeatedly (e.g. every 15 minutes from a cron job).
create or replace function public.run_maintenance()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expired integer := 0;
  v_pkg record;
begin
  for v_pkg in
    select pp.id, pp.coach_id, pp.name, p.user_id
      from public.player_packages pp join public.players p on p.id = pp.player_id
     where pp.status = 'active' and pp.expires_at < now()
     for update of pp skip locked
  loop
    update public.player_packages set status = 'expired' where id = v_pkg.id;
    insert into public.package_transactions (player_package_id, transaction_type, credit_amount, reason)
    values (v_pkg.id, 'expire', 0, 'expired_automatically');
    perform private.notify(v_pkg.user_id, v_pkg.coach_id, 'package_expired', 'החבילה פגה',
      format('תוקף החבילה "%s" הסתיים. אפשר לחדש דרך האזור האישי.', v_pkg.name), '/player/packages',
      jsonb_build_object('package_id', v_pkg.id, 'package_name', v_pkg.name), 'package_expired:' || v_pkg.id);
    v_expired := v_expired + 1;
  end loop;
  return jsonb_build_object('expired_packages', v_expired);
end;
$$;

-- ----------------------------------------------------------------------------- execute permissions
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;

grant execute on function private.current_coach_id() to authenticated;
grant execute on function private.current_player_id() to authenticated;
grant execute on function private.current_player_coach_id() to authenticated;

grant execute on function public.get_available_slots(date, date) to authenticated;
grant execute on function public.assign_package(uuid, uuid, boolean, text, numeric, text, text) to authenticated;
grant execute on function public.confirm_manual_payment(uuid, text) to authenticated;
grant execute on function public.request_package_purchase(uuid, text) to authenticated;
grant execute on function public.adjust_package_credits(uuid, integer, text) to authenticated;
grant execute on function public.extend_package(uuid, date, text) to authenticated;
grant execute on function public.set_package_frozen(uuid, boolean, text) to authenticated;
grant execute on function public.cancel_package(uuid, text) to authenticated;
grant execute on function public.book_session(timestamptz, text, uuid, uuid, timestamptz, text) to authenticated;
grant execute on function public.cancel_session(uuid, text, boolean) to authenticated;
grant execute on function public.complete_session(uuid) to authenticated;
grant execute on function public.mark_no_show(uuid, boolean) to authenticated;
grant execute on function public.reopen_session(uuid, text) to authenticated;
grant execute on function public.resolve_cancellation_request(uuid, boolean) to authenticated;
grant execute on function public.reschedule_session(uuid, timestamptz, timestamptz, uuid) to authenticated;
grant execute on function public.update_my_player_profile(text, boolean, boolean) to authenticated;
grant execute on function public.mark_content_progress(uuid, text) to authenticated;

-- Server-only (service role): payment provider callbacks and cron.
grant execute on function public.mark_payment_paid(uuid, text, numeric) to service_role;
grant execute on function public.mark_payment_failed(uuid, text) to service_role;
grant execute on function public.run_maintenance() to service_role;

-- Keep future functions closed by default.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
