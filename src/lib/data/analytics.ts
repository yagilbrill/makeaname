import "server-only";
import { lastMonths, type Period } from "@/lib/analytics";
import { zonedMidnight } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

const PAGE = 1000;

/** The API returns at most 1000 rows per request, so read until a page comes back short. */
async function readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE) return rows;
  }
}

export async function getPaidPayments(coachId: string, period: Period) {
  const supabase = await createClient();
  const from = zonedMidnight(`${lastMonths(period)[0]}-01`).toISOString();
  return readAll((a, b) =>
    supabase
      .from("payments").select("id, amount, refunded_amount, paid_at, method, status, notes, players(first_name, last_name)")
      .eq("coach_id", coachId).in("status", ["paid", "partially_refunded", "refunded"]).gte("paid_at", from)
      .order("paid_at").order("id").range(a, b),
  );
}

export async function getPeriodSessions(coachId: string, period: Period) {
  const supabase = await createClient();
  const from = zonedMidnight(`${lastMonths(period)[0]}-01`).toISOString();
  return readAll((a, b) =>
    supabase
      .from("training_sessions").select("id, player_id, start_time, end_time, status, players(first_name, last_name), training_locations(name)")
      .eq("coach_id", coachId).gte("start_time", from).lte("start_time", new Date().toISOString())
      .order("start_time").order("id").range(a, b),
  );
}

export async function getActivePlayers(coachId: string) {
  const supabase = await createClient();
  return readAll((a, b) =>
    supabase.from("players").select("id, first_name, last_name, status").eq("coach_id", coachId).neq("status", "archived").order("first_name").order("id").range(a, b),
  );
}
