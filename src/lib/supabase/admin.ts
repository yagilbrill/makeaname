import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Privileged client (bypasses RLS). Server-only: use it ONLY for operations
 * that cannot run as the user — account provisioning, invitation acceptance,
 * verified payment webhooks and scheduled jobs. Never pass its results to
 * the client without filtering.
 */
export function createAdminClient() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) {
    throw new Error("Missing SUPABASE_SECRET_KEY (server-only). See .env.example.");
  }
  return createClient<Database>(publicEnv.supabaseUrl, secret, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
