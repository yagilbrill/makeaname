-- =============================================================================
-- Automation: session reminders, low balance, expiring packages, waiting list.
-- Everything is in-app and idempotent (notification dedupe keys).
-- =============================================================================

-- One live waiting-list entry per player.
create unique index waiting_list_one_live_per_player on public.waiting_list (player_id)
  where status in ('active', 'notified');

-- Does a session time fit what the player asked for? Empty days = any day.
create or replace function private.waiting_matches(
  p_entry public.waiting_list, p_start timestamptz, p_end timestamptz, p_tz text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select (cardinality(p_entry.preferred_days) = 0
          or extract(dow from p_start at time zone p_tz)::smallint = any (p_entry.preferred_days))
     and (p_entry.preferred_time_start is null or (p_start at time zone p_tz)::time >= p_entry.preferred_time_start)
     and (p_entry.preferred_time_end is null or (p_end at time zone p_tz)::time <= p_entry.preferred_time_end)
$$;

-- Tells waiting players about a time that has just been freed. Only times that
-- can really be booked are offered, and only to players whose package covers them.
create or replace function private.offer_freed_time(
  p_coach_id uuid, p_start timestamptz, p_end timestamptz, p_except uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tz  text;
  v_day date;
  v_row record;
begin
  if p_end <= now() then
    return;
  end if;
  select c.timezone into v_tz from public.coaches c where c.id = p_coach_id;
  v_day := (p_start at time zone v_tz)::date;
  for v_row in
    select distinct on (w.id) w.id, p.user_id, cs.slot_start
      from public.waiting_list w
      join public.players p on p.id = w.player_id and p.status = 'active'
      join private.compute_slots(p_coach_id, v_day, v_day) cs
        on tstzrange(cs.slot_start, cs.slot_end, '[)') && tstzrange(p_start, p_end, '[)')
     where w.coach_id = p_coach_id
       and w.status in ('active', 'notified')
       and w.player_id <> p_except
       and p.user_id is not null
       and private.waiting_matches(w, cs.slot_start, cs.slot_end, v_tz)
       and exists (select 1 from public.player_packages pp
                    where pp.player_id = w.player_id and pp.status = 'active'
                      and pp.available_credits > 0 and pp.expires_at >= cs.slot_end)
     order by w.id, cs.slot_start
  loop
    perform private.notify(v_row.user_id, p_coach_id, 'slot_available', 'התפנה אימון',
      format('התפנה מקום ב-%s. הראשון שקובע מקבל אותו.', private.local_label(v_row.slot_start, v_tz)),
      '/player/calendar', jsonb_build_object('start_time', v_row.slot_start),
      'slot_available:' || v_row.id || ':' || extract(epoch from v_row.slot_start)::bigint);
    update public.waiting_list set status = 'notified', last_notified_at = now() where id = v_row.id;
  end loop;
end;
$$;

create or replace function private.sessions_waiting_list()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- The player got a time that suits them: they no longer need to wait.
  if new.status = 'scheduled' and (tg_op = 'INSERT' or new.start_time <> old.start_time) then
    update public.waiting_list w
       set status = 'fulfilled'
      from public.coaches c
     where c.id = new.coach_id and w.player_id = new.player_id and w.status in ('active', 'notified')
       and private.waiting_matches(w, new.start_time, new.end_time, c.timezone);
  end if;
  if tg_op = 'UPDATE' and old.status in ('scheduled', 'pending_approval')
     and (new.status in ('canceled', 'late_canceled') or new.start_time <> old.start_time) then
    begin
      perform private.offer_freed_time(old.coach_id, old.start_time, old.end_time, old.player_id);
    exception when others then
      -- Telling others must never stop a player from canceling.
      raise warning 'waiting list offer failed: %', sqlerrm;
    end;
  end if;
  return null;
end;
$$;
create trigger training_sessions_waiting_list
  after insert or update of status, start_time on public.training_sessions
  for each row execute function private.sessions_waiting_list();

-- ----------------------------------------------------------------------------- scheduled maintenance
create or replace function public.run_maintenance()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expired  integer := 0;
  v_sessions integer;
  v_low      integer;
  v_expiring integer;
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
      format('תוקף החבילה "%s" הסתיים. אפשר לחדש דרך האזור האישי.', v_pkg.name), '/player/dashboard',
      jsonb_build_object('package_id', v_pkg.id, 'package_name', v_pkg.name), 'package_expired:' || v_pkg.id);
    v_expired := v_expired + 1;
  end loop;

  -- Session reminders. The key includes the time, so a moved session is reminded again.
  -- Sessions booked inside the reminder window were confirmed moments ago: no reminder.
  insert into public.notifications (user_id, coach_id, type, title, message, action_url, data, dedupe_key)
  select p.user_id, s.coach_id, 'session_reminder', 'תזכורת לאימון',
         format('יש לך אימון ב-%s.', private.local_label(s.start_time, c.timezone)), '/player/calendar',
         jsonb_build_object('session_id', s.id, 'start_time', s.start_time),
         'session_reminder:' || s.id || ':' || extract(epoch from s.start_time)::bigint
    from public.training_sessions s
    join public.coaches c on c.id = s.coach_id
    join public.players p on p.id = s.player_id and p.status = 'active' and p.user_id is not null
    left join public.notification_preferences np on np.user_id = p.user_id
    cross join lateral (select make_interval(hours => private.setting_int(c.settings, 'session_reminder_hours', 24)) as ahead) w
   where s.status = 'scheduled' and coalesce(np.reminders, true)
     and s.start_time > now() and s.start_time <= now() + w.ahead
     and s.created_at < s.start_time - w.ahead
  on conflict (dedupe_key) do nothing;
  get diagnostics v_sessions = row_count;

  -- Low balance across all usable packages; one message per newest package.
  insert into public.notifications (user_id, coach_id, type, title, message, action_url, data, dedupe_key)
  select p.user_id, p.coach_id, 'low_balance', 'האימונים עומדים להיגמר',
         format('אימונים שנשאר לך לקבוע: %s. כדאי לדבר עם המאמן על חידוש.', b.remaining), '/player/dashboard',
         jsonb_build_object('remaining', b.remaining, 'package_id', b.newest), 'low_balance:' || b.newest
    from public.players p
    join public.coaches c on c.id = p.coach_id
    join lateral (
      select sum(pp.available_credits)::integer as remaining,
             (array_agg(pp.id order by pp.expires_at desc, pp.id))[1] as newest
        from public.player_packages pp
       where pp.player_id = p.id and pp.status = 'active' and pp.expires_at > now()
    ) b on b.newest is not null
    left join public.notification_preferences np on np.user_id = p.user_id
   where p.status = 'active' and p.user_id is not null and coalesce(np.reminders, true)
     and b.remaining <= private.setting_int(c.settings, 'low_balance_threshold', 2)
  on conflict (dedupe_key) do nothing;
  get diagnostics v_low = row_count;

  -- Packages about to expire with sessions still unused. Extending one re-arms it.
  insert into public.notifications (user_id, coach_id, type, title, message, action_url, data, dedupe_key)
  select p.user_id, pp.coach_id, 'package_expiring', 'החבילה עומדת לפוג',
         format('החבילה בתוקף עד %s. אימונים שעוד לא נקבעו: %s.',
                to_char(pp.expires_at at time zone c.timezone, 'DD.MM.YYYY'), pp.available_credits), '/player/calendar',
         jsonb_build_object('package_id', pp.id, 'package_name', pp.name, 'expires_at', pp.expires_at, 'remaining', pp.available_credits),
         'package_expiring:' || pp.id || ':' || extract(epoch from pp.expires_at)::bigint
    from public.player_packages pp
    join public.coaches c on c.id = pp.coach_id
    join public.players p on p.id = pp.player_id and p.status = 'active' and p.user_id is not null
    left join public.notification_preferences np on np.user_id = p.user_id
   where pp.status = 'active' and pp.available_credits > 0 and coalesce(np.reminders, true)
     and pp.expires_at > now()
     and pp.expires_at <= now() + make_interval(days => private.setting_int(c.settings, 'expiry_reminder_days', 7))
  on conflict (dedupe_key) do nothing;
  get diagnostics v_expiring = row_count;

  return jsonb_build_object('expired_packages', v_expired, 'session_reminders', v_sessions,
                            'low_balance', v_low, 'expiring_packages', v_expiring);
end;
$$;

revoke execute on function private.waiting_matches(public.waiting_list, timestamptz, timestamptz, text) from public, anon, authenticated;
revoke execute on function private.offer_freed_time(uuid, timestamptz, timestamptz, uuid) from public, anon, authenticated;
revoke execute on function private.sessions_waiting_list() from public, anon, authenticated;
