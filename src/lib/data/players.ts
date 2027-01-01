import "server-only";
import { createClient } from "@/lib/supabase/server";
import { availableCredits, packageDisplayStatus, type PackageDisplayStatus, type PackageStatus } from "@/lib/packages/credits";
import type { CoachSettings } from "@/lib/settings/defaults";

export const PLAYER_FILTERS = ["active", "inactive", "expired", "low_balance", "open_payments", "no_upcoming"] as const;
export type PlayerFilter = (typeof PLAYER_FILTERS)[number];

export interface PlayerListRow {
  id: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  email: string | null;
  position: string | null;
  level: string | null;
  status: string;
  profileImagePath: string | null;
  packageName: string | null;
  packageStatus: PackageDisplayStatus | null;
  remaining: number | null;
  expiresAt: string | null;
  nextSession: string | null;
  lastSession: string | null;
  paymentStatus: string | null;
}

export async function listPlayers(coachId: string, settings: CoachSettings, now = new Date()): Promise<PlayerListRow[]> {
  const supabase = await createClient();
  const [players, packages, upcoming, past, payments] = await Promise.all([
    supabase
      .from("players")
      .select("id, first_name, last_name, phone, email, position, level, status, profile_image_path")
      .eq("coach_id", coachId)
      .neq("status", "archived")
      .order("first_name"),
    supabase
      .from("player_packages")
      .select("player_id, name, status, total_credits, used_credits, reserved_credits, expires_at, created_at")
      .eq("coach_id", coachId)
      .neq("status", "canceled")
      .order("created_at", { ascending: false }),
    supabase
      .from("training_sessions")
      .select("player_id, start_time")
      .eq("coach_id", coachId)
      .in("status", ["scheduled", "pending_approval"])
      .gte("start_time", now.toISOString())
      .order("start_time"),
    supabase
      .from("training_sessions")
      .select("player_id, start_time")
      .eq("coach_id", coachId)
      .eq("status", "completed")
      .lt("start_time", now.toISOString())
      .order("start_time", { ascending: false }),
    supabase
      .from("payments")
      .select("player_id, status, created_at")
      .eq("coach_id", coachId)
      .order("created_at", { ascending: false }),
  ]);
  for (const r of [players, packages, upcoming, past, payments]) if (r.error) throw r.error;

  const first = <T extends { player_id: string }>(rows: T[] | null) => {
    const map = new Map<string, T>();
    for (const row of rows ?? []) if (!map.has(row.player_id)) map.set(row.player_id, row);
    return map;
  };
  const nextByPlayer = first(upcoming.data);
  const lastByPlayer = first(past.data);

  // Open payments win over the latest paid one, so they stand out.
  const paymentByPlayer = new Map<string, string>();
  for (const p of payments.data ?? []) {
    const current = paymentByPlayer.get(p.player_id);
    if (!current || ((p.status === "pending" || p.status === "failed") && current === "paid")) {
      paymentByPlayer.set(p.player_id, p.status);
    }
  }

  return (players.data ?? []).map((p) => {
    const own = (packages.data ?? []).filter((pkg) => pkg.player_id === p.id);
    // Most relevant package: usable active > pending > frozen > most recent.
    const rank = (s: string) => ({ active: 0, pending_payment: 1, frozen: 2 })[s] ?? 3;
    const pkg = [...own].sort((a, b) => rank(a.status) - rank(b.status))[0];
    const credits = pkg ? { ...pkg, status: pkg.status as PackageStatus } : null;
    return {
      id: p.id,
      firstName: p.first_name,
      lastName: p.last_name,
      phone: p.phone,
      email: p.email,
      position: p.position,
      level: p.level,
      status: p.status,
      profileImagePath: p.profile_image_path,
      packageName: pkg?.name ?? null,
      packageStatus: credits ? packageDisplayStatus(credits, settings.low_balance_threshold, now) : null,
      remaining: credits ? availableCredits(credits) : null,
      expiresAt: pkg?.expires_at ?? null,
      nextSession: nextByPlayer.get(p.id)?.start_time ?? null,
      lastSession: lastByPlayer.get(p.id)?.start_time ?? null,
      paymentStatus: paymentByPlayer.get(p.id) ?? null,
    };
  });
}

export function filterPlayers(rows: PlayerListRow[], filter: PlayerFilter | null, query: string | null): PlayerListRow[] {
  let result = rows;
  if (query) {
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, "");
    result = result.filter(
      (r) =>
        `${r.firstName} ${r.lastName}`.toLowerCase().includes(q) ||
        (r.email ?? "").toLowerCase().includes(q) ||
        (digits.length >= 3 && (r.phone ?? "").replace(/\D/g, "").includes(digits)),
    );
  }
  switch (filter) {
    case "active":
      return result.filter((r) => r.status === "active");
    case "inactive":
      return result.filter((r) => r.status === "inactive");
    case "expired":
      return result.filter((r) => r.packageStatus === "expired");
    case "low_balance":
      return result.filter((r) => r.packageStatus === "low_balance" || r.remaining === 0);
    case "open_payments":
      return result.filter((r) => r.paymentStatus === "pending" || r.paymentStatus === "failed");
    case "no_upcoming":
      return result.filter((r) => r.status === "active" && !r.nextSession);
    default:
      return result;
  }
}
