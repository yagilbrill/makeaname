import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Everything the coach sees on one player's page. Null when the player is not theirs. */
export async function getPlayerProfile(coachId: string, playerId: string) {
  const supabase = await createClient();
  const { data: player, error } = await supabase.from("players").select("*").eq("id", playerId).eq("coach_id", coachId).maybeSingle();
  if (error) throw error;
  if (!player) return null;

  const [notes, packages, payments, sessions, templates, invitation] = await Promise.all([
    supabase.from("player_private_notes").select("notes").eq("player_id", playerId).maybeSingle(),
    supabase
      .from("player_packages")
      .select(
        "id, name, price, status, total_credits, used_credits, reserved_credits, validity_days, expires_at, created_at, " +
          "package_transactions(id, transaction_type, credit_amount, reason, created_at)",
      )
      .eq("player_id", playerId)
      .order("created_at", { ascending: false })
      .order("created_at", { referencedTable: "package_transactions", ascending: false }),
    supabase
      .from("payments")
      .select("id, amount, method, status, paid_at, notes, created_at")
      .eq("player_id", playerId)
      .order("created_at", { ascending: false }),
    supabase
      .from("training_sessions")
      .select("id, start_time, end_time, status, plan, training_locations(name)")
      .eq("player_id", playerId)
      .order("start_time", { ascending: false })
      .limit(50),
    supabase
      .from("package_templates")
      .select("id, name, session_count, price, validity_days")
      .eq("coach_id", coachId)
      .eq("status", "active")
      .order("sort_order"),
    supabase
      .from("player_invitations")
      .select("expires_at")
      .eq("player_id", playerId)
      .is("accepted_at", null)
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  for (const r of [notes, packages, payments, sessions, templates, invitation]) if (r.error) throw r.error;

  return {
    player,
    notes: notes.data?.notes ?? "",
    packages: (packages.data ?? []) as unknown as PlayerPackage[],
    payments: payments.data ?? [],
    sessions: sessions.data ?? [],
    templates: templates.data ?? [],
    invitationExpiresAt: invitation.data?.expires_at ?? null,
  };
}

export interface PlayerPackage {
  id: string;
  name: string;
  price: number;
  status: string;
  total_credits: number;
  used_credits: number;
  reserved_credits: number;
  validity_days: number;
  expires_at: string | null;
  created_at: string;
  package_transactions: { id: string; transaction_type: string; credit_amount: number; reason: string | null; created_at: string }[];
}
