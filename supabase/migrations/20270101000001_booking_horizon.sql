-- New businesses let players book up to 90 days ahead (was 30).
-- Existing coaches keep the value they have; it is editable in Settings.
do $$
declare
  v_default jsonb;
begin
  execute 'select ' || (
    select pg_get_expr(d.adbin, d.adrelid)
    from pg_attrdef d
    join pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum
    where d.adrelid = 'public.coaches'::regclass and a.attname = 'settings'
  ) into v_default;
  execute format('alter table public.coaches alter column settings set default %L::jsonb',
                 v_default || '{"max_advance_booking_days": 90}'::jsonb);
end $$;
