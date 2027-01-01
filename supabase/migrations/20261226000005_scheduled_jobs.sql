-- =============================================================================
-- Scheduled maintenance via pg_cron (runs inside the database, no HTTP needed).
-- public.run_maintenance() is idempotent: re-running it never duplicates
-- state changes or notifications (dedupe keys).
-- =============================================================================
create extension if not exists pg_cron with schema pg_catalog;

grant usage on schema cron to postgres;

select cron.schedule(
  'makeaname-maintenance',
  '*/15 * * * *',
  $$select public.run_maintenance()$$
);
