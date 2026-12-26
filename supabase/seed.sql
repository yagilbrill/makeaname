-- =============================================================================
-- DEVELOPMENT-ONLY demo data. NEVER run against production.
-- `supabase db reset` loads this file automatically on LOCAL databases only.
--
-- All dates are generated relative to now(), so the demo always has a
-- realistic mix of past, today's and upcoming sessions.
--
-- Demo accounts (password for all: demo1234)
--   coach@makeaname.dev            — the coach
--   player01@makeaname.dev ...     — players 01..15 (player 16 is "invited", no account yet)
-- =============================================================================

do $seed$
declare
  v_coach_user uuid := '00000000-0000-4000-a000-000000000001';
  v_coach_id   uuid := '10000000-0000-4000-a000-000000000001';
  v_loc_field  uuid := '20000000-0000-4000-a000-000000000001';
  v_loc_hall   uuid := '20000000-0000-4000-a000-000000000002';
  v_tpl_single uuid := '30000000-0000-4000-a000-000000000001';
  v_tpl_start  uuid := '30000000-0000-4000-a000-000000000002';
  v_tpl_dev    uuid := '30000000-0000-4000-a000-000000000003';
  v_tpl_pro    uuid := '30000000-0000-4000-a000-000000000004';
  v_tz         text := 'Asia/Jerusalem';
  v_today      date := (now() at time zone 'Asia/Jerusalem')::date;
  v_pw         text := extensions.crypt('demo1234', extensions.gen_salt('bf'));

  first_names text[] := array['עידו','נועם','איתי','יונתן','אורי','דניאל','עומר','אריאל',
                              'רועי','אלון','יהונתן','תומר','מאיה','ליאור','שירה','אביב'];
  last_names  text[] := array['לוי','כהן','מזרחי','פרץ','ביטון','אברהם','פרידמן','דהן',
                              'אזולאי','שפירא','גבאי','חדד','רוזן','בן דוד','קפלן','סעדה'];
  positions   text[] := array['קשר אחורי','חלוץ','מגן ימני','בלם','קשר התקפי','שוער','כנף שמאל','קשר מרכזי',
                              'חלוץ','מגן שמאלי','בלם','כנף ימין','קשרית','חלוץ','מגינה','קשר מרכזי'];
  levels      text[] := array['advanced','intermediate','intermediate','advanced','professional','beginner','intermediate','advanced',
                              'beginner','intermediate','advanced','intermediate','advanced','beginner','intermediate','beginner'];
  clubs       text[] := array['הפועל תל אביב נוער','מכבי הרצליה','בית"ר נס ציונה','הפועל רעננה','מכבי פתח תקווה נערים',
                              null,'הפועל כפר סבא','מכבי נתניה','בני יהודה ילדים',null,'הכח עמידר רמת גן','עירוני רמת השרון',
                              'קבוצת נשים – רמת השרון',null,'מכבי חיפה נערות',null];
  goals_list  text[] := array[
    'לשפר את קבלת ההחלטות תחת לחץ ואת הסריקה לפני קבלת כדור',
    'לחזק סיום מצבים ותנועה ללא כדור ברחבה',
    'לשפר את המשחק ההתקפי מהאגף ואת ההגבהות',
    'לבנות ביטחון במשחק רגל חלשה ובפתיחת משחק',
    'להתכונן למבחני קבלה לנבחרת הנוער',
    'לפתח יסודות: קבלת כדור, מסירה ותנועה',
    'לשפר מהירות וזריזות במצבי אחד על אחד',
    'לשלוט בקצב המשחק ובמשחק בנגיעה',
    'להכיר את עקרונות המשחק ולהנות מהאימון',
    'לשפר מיקום הגנתי ותזמון יציאה לכדור',
    'לשפר משחק אוויר ויציאה עם כדור מההגנה',
    'לשפר דריבל וחדירה לאמצע',
    'לחזק מסירות ארוכות ושינוי כיוון משחק',
    'לבנות כושר בסיסי וביטחון עם הכדור',
    'לשפר משחק הגנה אחד על אחד',
    'להתחיל לשחק באופן מסודר ולבנות בסיס טכני'];

  topic_titles text[] := array['קבלת החלטות','משחק תחת לחץ','סריקת המגרש','תנועה ללא כדור','מיקום במגרש',
                               'קבלת כדור','משחק בנגיעה','מסירות','משחק הגנה','תנועה התקפית','הבנת מצבי משחק'];
  topic_cats   text[] := array['טקטי','מנטלי','טקטי','התקפה','טקטי','טכני','טכני','טכני','הגנה','התקפה','טקטי'];
  topic_ids    uuid[] := '{}';

  player_ids   uuid[] := '{}';
  v_user_id    uuid;
  v_player_id  uuid;
  v_pkg_id     uuid;
  v_pay_id     uuid;
  i            integer;
  d            date;
  r            record;
  k            integer;
  v_slot_start timestamptz;
  v_slot_end   timestamptz;
  v_choice     integer;
  v_tries      integer;
  v_session_id uuid;
  v_is_past    boolean;
  v_hash       integer;
  v_cnt        integer := 0;
  v_content    uuid[] := '{}';
  v_tmp        uuid;
begin
  if exists (select 1 from public.coaches where id = v_coach_id) then
    raise notice 'Seed already applied, skipping';
    return;
  end if;

  -- --------------------------------------------------------------------------- auth users
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_coach_user, 'authenticated', 'authenticated',
          'coach@makeaname.dev', v_pw, now(),
          '{"provider":"email","providers":["email"],"role":"coach"}', '{"full_name":"אורי כהן"}',
          now() - interval '120 days', now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_coach_user, v_coach_user::text,
          jsonb_build_object('sub', v_coach_user::text, 'email', 'coach@makeaname.dev', 'email_verified', true),
          'email', now(), now(), now());

  -- --------------------------------------------------------------------------- coach & catalog
  insert into public.coaches (id, user_id, business_name, coach_name, tagline, phone, email, onboarding_completed_at)
  values (v_coach_id, v_coach_user, 'MakeAName', 'אורי כהן', 'Train. Develop. Perform.',
          '050-1234567', 'coach@makeaname.dev', now() - interval '119 days');

  insert into public.training_locations (id, coach_id, name, address, is_default) values
    (v_loc_field, v_coach_id, 'מגרש סינטטי – פארק הירקון', 'שדרות רוקח, תל אביב', true),
    (v_loc_hall,  v_coach_id, 'אולם ספורט – המרכז הקהילתי', 'רחוב הנרייטה סולד 4, רמת השרון', false);

  insert into public.package_templates (id, coach_id, name, description, session_count, price, validity_days, sort_order) values
    (v_tpl_single, v_coach_id, 'אימון בודד',    'אימון אישי חד-פעמי',                      1,  250, 30,  1),
    (v_tpl_start,  v_coach_id, 'חבילת התחלה',   '4 אימונים אישיים להיכרות ובניית בסיס',     4,  920, 60,  2),
    (v_tpl_dev,    v_coach_id, 'חבילת פיתוח',   '8 אימונים עם תוכנית פיתוח אישית',          8,  1760, 90, 3),
    (v_tpl_pro,    v_coach_id, 'חבילה מקצועית', '12 אימונים, תוכנית מלאה ומעקב צמוד',       12, 2520, 120, 4);

  -- Weekly availability (0 = Sunday). Wednesday is off.
  insert into public.availability_rules (coach_id, day_of_week, start_time, end_time, location_id) values
    (v_coach_id, 0, '15:00', '21:00', v_loc_field),
    (v_coach_id, 1, '16:00', '20:00', v_loc_field),
    (v_coach_id, 2, '15:00', '21:00', v_loc_field),
    (v_coach_id, 4, '15:00', '20:00', v_loc_hall),
    (v_coach_id, 5, '08:00', '13:00', v_loc_field);

  -- A blocked personal event next week (Monday 16:00-18:00).
  insert into public.availability_exceptions (coach_id, start_time, end_time, type, title)
  values (v_coach_id,
          ((v_today + ((8 - extract(dow from v_today)::int) % 7 + 1))::timestamp + time '16:00') at time zone v_tz,
          ((v_today + ((8 - extract(dow from v_today)::int) % 7 + 1))::timestamp + time '18:00') at time zone v_tz,
          'personal', 'אירוע משפחתי');

  for i in 1 .. array_length(topic_titles, 1) loop
    insert into public.learning_topics (coach_id, title, category, description)
    values (v_coach_id, topic_titles[i], topic_cats[i], 'נושא למידה: ' || topic_titles[i])
    returning id into v_tmp;
    topic_ids := topic_ids || v_tmp;
  end loop;

  -- --------------------------------------------------------------------------- players
  for i in 1 .. 16 loop
    v_player_id := ('40000000-0000-4000-a000-0000000000' || lpad(i::text, 2, '0'))::uuid;
    player_ids := player_ids || v_player_id;
    v_user_id := null;
    if i <= 15 then
      v_user_id := ('00000000-0000-4000-b000-0000000000' || lpad(i::text, 2, '0'))::uuid;
      insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                              raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                              confirmation_token, recovery_token, email_change_token_new, email_change)
      values ('00000000-0000-0000-0000-000000000000', v_user_id, 'authenticated', 'authenticated',
              'player' || lpad(i::text, 2, '0') || '@makeaname.dev', v_pw, now(),
              '{"provider":"email","providers":["email"],"role":"player"}',
              jsonb_build_object('full_name', first_names[i] || ' ' || last_names[i]),
              now() - interval '100 days', now(), '', '', '', '');
      insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
      values (gen_random_uuid(), v_user_id, v_user_id::text,
              jsonb_build_object('sub', v_user_id::text, 'email', 'player' || lpad(i::text, 2, '0') || '@makeaname.dev',
                                 'email_verified', true),
              'email', now(), now(), now());
    end if;

    insert into public.players (id, coach_id, user_id, first_name, last_name, phone, email, date_of_birth,
                                position, level, club, goals, guardian_name, guardian_phone, guardian_relation, status)
    values (v_player_id, v_coach_id, v_user_id, first_names[i], last_names[i],
            '05' || (i % 5 + 2) || '-' || lpad((3100000 + i * 73129)::text, 7, '0'),
            'player' || lpad(i::text, 2, '0') || '@makeaname.dev',
            v_today - ((11 + (i % 9)) * 365 + i * 17),
            positions[i], levels[i], clubs[i], goals_list[i],
            case when 11 + (i % 9) < 16 then 'הורה של ' || first_names[i] end,
            case when 11 + (i % 9) < 16 then '054-' || lpad((7700000 + i * 3511)::text, 7, '0') end,
            case when 11 + (i % 9) < 16 then 'הורה' end,
            case when i = 16 then 'invited' when i = 14 then 'inactive' else 'active' end);

    insert into public.player_private_notes (player_id, coach_id, notes)
    values (v_player_id, v_coach_id,
            case i % 4 when 0 then 'מגיע עם מוטיבציה גבוהה. לשים לב לעומס – משחק גם בקבוצה 3 פעמים בשבוע.'
                       when 1 then 'הורים מעורבים מאוד. מעדיף אימונים בשעות אחה"צ המוקדמות.'
                       when 2 then 'צריך חיזוק בביטחון העצמי. מגיב טוב לחיזוקים חיוביים.'
                       else 'עבד על חזרה מפציעה בקרסול – להמשיך עם חימום ממושך.' end);

    insert into public.notification_preferences (user_id)
    select v_user_id where v_user_id is not null;
  end loop;

  insert into public.notification_preferences (user_id) values (v_coach_user);

  -- Invitation for the 16th player (token "demo-invite-token", sha256 stored).
  insert into public.player_invitations (coach_id, player_id, email, token_hash, expires_at, created_by)
  values (v_coach_id, player_ids[16], 'player16@makeaname.dev',
          encode(extensions.digest('demo-invite-token', 'sha256'), 'hex'), now() + interval '7 days', v_coach_user);

  -- --------------------------------------------------------------------------- packages
  -- seed_pkg.cap = how many credits the session generator may use.
  create temporary table seed_pkg (pkg_id uuid, player_id uuid, cap integer, used integer default 0) on commit drop;

  for i in 1 .. 15 loop
    if i = 7 or i = 14 then
      continue; -- 7: no package at all, 14: inactive player
    end if;

    -- payment
    insert into public.payments (coach_id, player_id, amount, method, provider, status, paid_at, recorded_by, created_at)
    values (v_coach_id, player_ids[i],
            case when i in (1, 5, 9, 13) then 2520 when i in (2, 6, 10) then 920 else 1760 end,
            (array['bit','cash','bank_transfer','credit_card'])[(i % 4) + 1],
            'manual',
            case when i = 12 then 'pending' else 'paid' end,
            case when i = 12 then null else now() - make_interval(days => 20 + i * 3) end,
            v_coach_user, now() - make_interval(days => 20 + i * 3))
    returning id into v_pay_id;

    insert into public.player_packages (coach_id, player_id, package_template_id, name, price, total_credits,
                                        validity_days, purchased_at, activated_at, expires_at, status, payment_id, created_at)
    values (v_coach_id, player_ids[i],
            case when i in (1, 5, 9, 13) then v_tpl_pro when i in (2, 6, 10) then v_tpl_start else v_tpl_dev end,
            case when i in (1, 5, 9, 13) then 'חבילה מקצועית' when i in (2, 6, 10) then 'חבילת התחלה' else 'חבילת פיתוח' end,
            case when i in (1, 5, 9, 13) then 2520 when i in (2, 6, 10) then 920 else 1760 end,
            case when i in (1, 5, 9, 13) then 12 when i in (2, 6, 10) then 4 else 8 end,
            case when i in (1, 5, 9, 13) then 120 when i in (2, 6, 10) then 60 else 90 end,
            now() - make_interval(days => 20 + i * 3),
            case when i = 12 then null else now() - make_interval(days => 20 + i * 3) end,
            case
              when i = 12 then null
              -- player 6: package expired 5 days ago
              when i = 6 then private.local_end_of_day(v_today - 5, v_tz)
              -- player 3: expires in 5 days (expiring soon)
              when i = 3 then private.local_end_of_day(v_today + 5, v_tz)
              else private.local_end_of_day(
                     ((now() - make_interval(days => 20 + i * 3)) at time zone v_tz)::date
                     + case when i in (1, 5, 9, 13) then 120 when i in (2, 6, 10) then 60 else 90 end, v_tz)
            end,
            case when i = 12 then 'pending_payment' else 'active' end,
            v_pay_id,
            now() - make_interval(days => 20 + i * 3))
    returning id into v_pkg_id;

    insert into public.package_transactions (player_package_id, transaction_type, credit_amount, reason, created_by, created_at)
    values (v_pkg_id, 'grant',
            case when i in (1, 5, 9, 13) then 12 when i in (2, 6, 10) then 4 else 8 end,
            'package_assigned', v_coach_user, now() - make_interval(days => 20 + i * 3));
    if i <> 12 then
      insert into public.package_transactions (player_package_id, transaction_type, credit_amount, created_by, created_at)
      values (v_pkg_id, 'activate', 0, v_coach_user, now() - make_interval(days => 20 + i * 3));
      insert into seed_pkg (pkg_id, player_id, cap)
      values (v_pkg_id, player_ids[i],
              case
                when i = 4 then 7          -- low balance: 1 left of 8
                when i = 8 then 6          -- 2 left of 8
                when i = 6 then 3          -- expired with 1 unused credit
                when i in (1, 5, 9, 13) then 9
                when i in (2, 10) then 3
                else 5 end);
    end if;
  end loop;

  -- --------------------------------------------------------------------------- sessions
  -- Walk every availability slot from 8 weeks ago to 2 weeks ahead and fill
  -- a deterministic subset with players that still have package capacity.
  -- Future days first so upcoming bookings get credits before history uses them up.
  for d in select gs::date from generate_series(v_today - 56, v_today + 14, interval '1 day') gs
           order by (gs::date < v_today), gs loop
    for r in select ar.* from public.availability_rules ar
              where ar.coach_id = v_coach_id and ar.day_of_week = extract(dow from d)::int loop
      k := 0;
      loop
        v_slot_start := (d::timestamp + r.start_time) at time zone v_tz + make_interval(mins => k * 75);
        v_slot_end   := v_slot_start + interval '60 minutes';
        exit when v_slot_end > (d::timestamp + r.end_time) at time zone v_tz;
        k := k + 1;

        v_hash := abs(hashtext(d::text || k::text)) % 100;
        v_is_past := v_slot_end < now();
        -- fill ~50% of past slots, ~35% of future slots (today ~70%)
        continue when (d = v_today and v_hash >= 70)
                   or (d <> v_today and v_is_past and v_hash >= 50)
                   or (d <> v_today and not v_is_past and v_hash >= 35);
        -- keep the blocked personal event free
        continue when exists (select 1 from public.availability_exceptions e
                               where e.coach_id = v_coach_id
                                 and tstzrange(e.start_time, e.end_time) && tstzrange(v_slot_start, v_slot_end));

        -- pick a player with capacity whose package covers this slot
        v_pkg_id := null;
        v_tries := 0;
        while v_pkg_id is null and v_tries < 15 loop
          v_choice := ((v_hash + v_tries * 7) % 15) + 1;
          select sp.pkg_id into v_pkg_id
            from seed_pkg sp join public.player_packages pp on pp.id = sp.pkg_id
           where sp.player_id = player_ids[v_choice]
             and sp.used < sp.cap
             and pp.activated_at <= v_slot_start
             and pp.expires_at >= v_slot_end
             -- expired package (player 6) only has past sessions
             and (v_is_past or pp.expires_at > now());
          v_tries := v_tries + 1;
        end loop;
        continue when v_pkg_id is null;
        v_player_id := player_ids[v_choice];

        -- occasional past cancellations
        if v_is_past and v_hash % 11 = 0 then
          insert into public.training_sessions (coach_id, player_id, player_package_id, location_id, start_time, end_time,
                                                status, credit_state, cancellation_reason, canceled_at, created_by, created_at)
          values (v_coach_id, v_player_id, v_pkg_id, coalesce(r.location_id, v_loc_field), v_slot_start, v_slot_end,
                  'canceled', 'released', 'מחלה', v_slot_start - interval '2 days', v_coach_user, v_slot_start - interval '6 days')
          returning id into v_session_id;
          insert into public.package_transactions (player_package_id, session_id, transaction_type, credit_amount, created_at) values
            (v_pkg_id, v_session_id, 'reserve', 1, v_slot_start - interval '6 days'),
            (v_pkg_id, v_session_id, 'release', 1, v_slot_start - interval '2 days');
          continue;
        end if;

        insert into public.training_sessions (coach_id, player_id, player_package_id, location_id, start_time, end_time,
                                              status, credit_state, plan, completed_at, created_by, created_at)
        values (v_coach_id, v_player_id, v_pkg_id, coalesce(r.location_id, v_loc_field), v_slot_start, v_slot_end,
                case when v_is_past then 'completed' else 'scheduled' end,
                case when v_is_past then 'consumed' else 'reserved' end,
                case when v_hash % 3 = 0 then null
                     else 'חימום דינמי, תרגול ' || topic_titles[(v_hash % 11) + 1] || ', משחקון 1 על 1 וסיכום' end,
                case when v_is_past then v_slot_end end,
                v_coach_user, v_slot_start - interval '5 days')
        returning id into v_session_id;

        update seed_pkg set used = used + 1 where pkg_id = v_pkg_id;
        update public.player_packages
           set used_credits = used_credits + case when v_is_past then 1 else 0 end,
               reserved_credits = reserved_credits + case when v_is_past then 0 else 1 end
         where id = v_pkg_id;
        insert into public.package_transactions (player_package_id, session_id, transaction_type, credit_amount, created_at)
        values (v_pkg_id, v_session_id, 'reserve', 1, v_slot_start - interval '5 days');

        if v_is_past then
          insert into public.package_transactions (player_package_id, session_id, transaction_type, credit_amount, created_at)
          values (v_pkg_id, v_session_id, 'consume', -1, v_slot_end);

          -- Topics covered (2 per session, recurring by design).
          insert into public.session_topics (session_id, topic_id) values
            (v_session_id, topic_ids[(v_hash % 4) + 1]),
            (v_session_id, topic_ids[((v_hash / 4) % 11) + 1])
          on conflict do nothing;

          -- Most completed sessions have a published summary; some are drafts; some missing.
          if v_hash % 7 <> 0 then
            insert into public.session_summaries (session_id, coach_id, player_id, objectives, achievements, improvements,
                                                  key_points, recommended_exercises, next_session_prep, player_feedback,
                                                  publication_status, published_at)
            values (v_session_id, v_coach_id, v_player_id,
                    'עבודה על ' || topic_titles[(v_hash % 4) + 1] || ' במצבי משחק',
                    'שיפור ניכר בסריקה לפני קבלת הכדור ובקצב קבלת ההחלטות',
                    'להמשיך לעבוד על פתיחת גוף ומגע ראשון לכיוון ההתקפה',
                    'להרים את הראש לפני שהכדור מגיע; לבחור את האפשרות הפשוטה תחת לחץ',
                    '3 סטים של 10 קבלות כדור מול קיר עם סריקה לפני כל קבלה',
                    'להגיע עם נעלי סינטטי ובקבוק מים. נתחיל ממשחקון 2 על 1',
                    'אימון מצוין! רואים שיפור אמיתי בקבלת ההחלטות. תמשיך לסרוק לפני כל קבלה.',
                    case when v_hash % 5 = 0 then 'draft' else 'published' end,
                    case when v_hash % 5 = 0 then null else v_slot_end + interval '3 hours' end);
            insert into public.session_private_notes (session_id, coach_id, notes)
            values (v_session_id, v_coach_id, 'נראה עייף בתחילת האימון – לבדוק עומסים בקבוצה.');
          end if;
        end if;
        v_cnt := v_cnt + 1;
      end loop;
    end loop;
  end loop;

  -- Statuses that follow from the generated usage.
  update public.player_packages set status = 'expired'
   where coach_id = v_coach_id and status = 'active' and expires_at < now();
  update public.player_packages set status = 'completed'
   where coach_id = v_coach_id and status = 'active' and used_credits >= total_credits;
  insert into public.package_transactions (player_package_id, transaction_type, credit_amount, reason)
  select id, 'expire', 0, 'expired_automatically' from public.player_packages
   where coach_id = v_coach_id and status = 'expired';

  -- One recent player cancellation (yesterday) for the action center.
  -- (Generated above as part of the pattern; ensure at least one exists.)

  -- --------------------------------------------------------------------------- programs & topics
  for i in 1 .. 15 loop
    continue when i = 14;
    insert into public.training_programs (coach_id, player_id, title, goals, description, recommendations, progress,
                                          start_date, target_date, status)
    values (v_coach_id, player_ids[i],
            'תוכנית פיתוח אישית – ' || first_names[i],
            array[goals_list[i], 'לשפר ' || topic_titles[(i % 11) + 1], 'עקביות בהגעה לאימונים'],
            'תוכנית לחצי עונה עם דגש על ' || topic_titles[(i % 11) + 1] || ' ו' || topic_titles[((i + 3) % 11) + 1],
            'לצפות בסרטוני הניתוח בספריית התוכן ולתרגל 15 דקות ביום עם כדור',
            least(90, 15 + i * 5), v_today - 40, v_today + 80, 'active');

    insert into public.player_learning_topics (coach_id, player_id, topic_id, status, priority, coach_feedback) values
      (v_coach_id, player_ids[i], topic_ids[(i % 11) + 1], 'in_progress', 'high', 'מתקדם יפה, להמשיך לחזק'),
      (v_coach_id, player_ids[i], topic_ids[((i + 3) % 11) + 1],
        (array['not_started','in_progress','needs_reinforcement','completed'])[(i % 4) + 1], 'medium', null),
      (v_coach_id, player_ids[i], topic_ids[((i + 6) % 11) + 1], 'completed', 'low', 'הושלם בהצלחה');
  end loop;

  -- --------------------------------------------------------------------------- content
  insert into public.educational_content (coach_id, title, description, type, category, external_url, body, duration_minutes, visibility)
  values
    (v_coach_id, 'סריקת המגרש – למה ואיך', 'הסבר על חשיבות הסריקה לפני קבלת כדור, עם דוגמאות ממשחקים',
     'youtube', 'טקטי', 'https://www.youtube.com/results?search_query=football+scanning+drills', null, 8, 'all_active'),
    (v_coach_id, 'תרגיל קיר: מגע ראשון', 'תרגיל ביתי לשיפור המגע הראשון ופתיחת הגוף',
     'exercise', 'טכני', null,
     E'1. עמדו 5 מטרים מהקיר.\n2. מסרו ברגל ימין וקבלו ברגל שמאל, פתחו את הגוף לצד.\n3. 3 סטים של 20 חזרות.\n4. לפני כל קבלה – הסתכלו מעבר לכתף.',
     15, 'all_active'),
    (v_coach_id, 'קבלת החלטות תחת לחץ', 'מאמר קצר על בחירת האפשרות הנכונה כשהיריב סוגר',
     'article', 'מנטלי', null,
     E'כשהיריב לוחץ, יש לנו פחות זמן – ולכן ההחלטה צריכה להתקבל לפני שהכדור מגיע.\n\nשלושה כללים: סרקו מוקדם, בחרו את האפשרות הפשוטה, ותקשרו עם החברים לקבוצה.',
     5, 'selected'),
    (v_coach_id, 'תנועה ללא כדור ברחבה', 'ניתוח תנועות של חלוצים לפני הגבהה',
     'video_link', 'התקפה', 'https://www.youtube.com/results?search_query=striker+movement+in+the+box', null, 12, 'selected'),
    (v_coach_id, 'תוכנית חימום לפני משחק', 'שגרת חימום של 15 דקות להפחתת פציעות',
     'instruction', 'כושר', null,
     E'5 דקות ריצה קלה ותנועתיות\n5 דקות תרגילי זריזות\n5 דקות עבודה עם כדור במהירות עולה',
     15, 'all_active'),
    (v_coach_id, 'משחק הגנה אחד על אחד', 'עקרונות עמידה, תזמון ויציאה לכדור',
     'article', 'הגנה', null, E'עמדו בזווית, הובילו את היריב לקו, ואל תמהרו להיכנס לתיקול.', 6, 'selected'),
    (v_coach_id, 'טיוטה: ניתוח משחק העונה', 'טיוטה פנימית – עדיין לא פורסם',
     'article', 'טקטי', null, 'בעבודה', 10, 'draft');

  select array_agg(id order by created_at, title) into v_content
    from public.educational_content where coach_id = v_coach_id;

  insert into public.content_topics (content_id, topic_id)
  select c.id, t.id from public.educational_content c join public.learning_topics t on t.coach_id = c.coach_id
   where c.coach_id = v_coach_id
     and ((c.title like 'סריקת%' and t.title = 'סריקת המגרש')
       or (c.title like 'תרגיל קיר%' and t.title = 'קבלת כדור')
       or (c.title like 'קבלת החלטות%' and t.title in ('קבלת החלטות', 'משחק תחת לחץ'))
       or (c.title like 'תנועה ללא כדור%' and t.title in ('תנועה ללא כדור', 'תנועה התקפית'))
       or (c.title like 'משחק הגנה%' and t.title = 'משחק הגנה'));

  -- Assign "selected" content to some players, with some opened/completed.
  insert into public.content_assignments (content_id, player_id, assigned_at, opened_at, completed_at)
  select c.id, p.id, now() - interval '10 days',
         case when (abs(hashtext(c.id::text || p.id::text)) % 3) > 0 then now() - interval '8 days' end,
         case when (abs(hashtext(c.id::text || p.id::text)) % 3) = 2 then now() - interval '7 days' end
    from public.educational_content c
    cross join lateral (select unnest(player_ids[1:8]) as id) p
   where c.coach_id = v_coach_id and c.visibility = 'selected';

  -- --------------------------------------------------------------------------- notifications
  insert into public.notifications (user_id, coach_id, type, title, message, action_url, data, created_at, read_at) values
    ('00000000-0000-4000-b000-000000000001', v_coach_id, 'summary_published', 'סיכום אימון חדש',
     'הועלה עבורך סיכום האימון האחרון.', '/player/calendar', '{}', now() - interval '1 day', null),
    ('00000000-0000-4000-b000-000000000001', v_coach_id, 'content_assigned', 'תוכן חדש עבורך',
     'המאמן שיתף איתך תוכן חדש: "קבלת החלטות תחת לחץ"', '/player/content', '{}', now() - interval '3 days', now() - interval '2 days'),
    ('00000000-0000-4000-b000-000000000004', v_coach_id, 'low_balance', 'נותר אימון אחד בחבילה',
     'נותר לך אימון אחד בחבילה. אפשר לחדש את החבילה דרך האזור האישי.', '/player/packages', '{"remaining":1}', now() - interval '2 hours', null),
    ('00000000-0000-4000-b000-000000000006', v_coach_id, 'package_expired', 'החבילה פגה',
     'תוקף החבילה "חבילת התחלה" הסתיים. אפשר לחדש דרך האזור האישי.', '/player/packages', '{}', now() - interval '5 days', null),
    (v_coach_user, v_coach_id, 'coach_new_booking', 'אימון חדש נקבע',
     'עידו לוי קבע/ה אימון חדש.', '/coach/calendar', '{}', now() - interval '3 hours', null),
    (v_coach_user, v_coach_id, 'payment_pending', 'תשלום פתוח',
     'לתומר חדד יש חבילה הממתינה לתשלום.', '/coach/payments', '{}', now() - interval '1 day', null);

  -- --------------------------------------------------------------------------- waiting list
  insert into public.waiting_list (coach_id, player_id, preferred_days, preferred_time_start, preferred_time_end, notes) values
    (v_coach_id, player_ids[2], '{0,2}', '16:00', '19:00', 'מעדיף אחרי בית הספר'),
    (v_coach_id, player_ids[9], '{4,5}', '08:00', '12:00', null);

  raise notice 'Seed complete: % sessions generated', v_cnt;
end;
$seed$;
