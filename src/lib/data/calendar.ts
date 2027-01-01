import "server-only";
import { dateChunks } from "@/lib/calendar/layout";
import { addDaysToKey, localDateKey, zonedMidnight } from "@/lib/format";
import { availableCredits, isExpired, type PackageStatus } from "@/lib/packages/credits";
import { createClient } from "@/lib/supabase/server";

const ON_CALENDAR = ["scheduled", "pending_approval", "completed", "no_show"];

/** Everything on the calendar for consecutive days: a week, or a month's grid (at most 62 days). */
export async function getCoachWeek(coachId: string, days: string[]) {
  const supabase = await createClient();
  const from = zonedMidnight(days[0]).toISOString();
  const to = zonedMidnight(addDaysToKey(days[days.length - 1], 1)).toISOString();
  const [sessions, rules, exceptions, slots] = await Promise.all([
    supabase
      .from("training_sessions")
      .select("id, player_id, start_time, end_time, status, plan, players(first_name, last_name), training_locations(name)")
      .eq("coach_id", coachId).in("status", ON_CALENDAR).lt("start_time", to).gt("end_time", from).order("start_time"),
    supabase.from("availability_rules").select("day_of_week, start_time, end_time, valid_from, valid_until").eq("coach_id", coachId).eq("active", true),
    supabase.from("availability_exceptions").select("id, type, title, start_time, end_time").eq("coach_id", coachId).lt("start_time", to).gt("end_time", from),
    supabase.rpc("get_available_slots", { p_from: days[0], p_to: days[days.length - 1] }),
  ]);
  for (const r of [sessions, rules, exceptions, slots]) if (r.error) throw r.error;
  return { sessions: sessions.data ?? [], rules: rules.data ?? [], exceptions: exceptions.data ?? [], slots: slots.data ?? [] };
}

export type WeekSession = Awaited<ReturnType<typeof getCoachWeek>>["sessions"][number];

/** Players who can be booked, with how many usable sessions each has left. */
export async function getBookingOptions(coachId: string, now = new Date()) {
  const supabase = await createClient();
  const [players, locations] = await Promise.all([
    supabase
      .from("players")
      .select("id, first_name, last_name, player_packages(status, total_credits, used_credits, reserved_credits, expires_at)")
      .eq("coach_id", coachId).in("status", ["active", "invited"]).order("first_name"),
    supabase.from("training_locations").select("id, name, is_default").eq("coach_id", coachId).eq("active", true).order("is_default", { ascending: false }),
  ]);
  for (const r of [players, locations]) if (r.error) throw r.error;
  return {
    locations: locations.data ?? [],
    players: (players.data ?? []).map((p) => ({
      id: p.id,
      name: `${p.first_name} ${p.last_name}`,
      left: p.player_packages
        .filter((k) => k.status === "active" && !isExpired({ expires_at: k.expires_at, status: k.status as PackageStatus }, now))
        .reduce((n, k) => n + availableCredits(k), 0),
    })),
  };
}

export async function getCoachHours(coachId: string, now = new Date()) {
  const supabase = await createClient();
  const [rules, exceptions, locations, sessions] = await Promise.all([
    supabase.from("availability_rules").select("id, day_of_week, start_time, end_time, training_locations(name)").eq("coach_id", coachId).eq("active", true).order("start_time"),
    supabase.from("availability_exceptions").select("id, type, title, start_time, end_time").eq("coach_id", coachId).gt("end_time", now.toISOString()).order("start_time"),
    supabase.from("training_locations").select("id, name, address, is_default").eq("coach_id", coachId).eq("active", true).order("is_default", { ascending: false }).order("name"),
    supabase.from("training_sessions").select("start_time, end_time").eq("coach_id", coachId).in("status", ["scheduled", "pending_approval"]).gt("end_time", now.toISOString()),
  ]);
  for (const r of [rules, exceptions, locations, sessions]) if (r.error) throw r.error;
  const booked = sessions.data ?? [];
  const time = (v: string) => new Date(v).getTime();
  return {
    rules: rules.data ?? [],
    locations: locations.data ?? [],
    exceptions: (exceptions.data ?? []).map((e) => ({
      ...e,
      conflicts: e.type === "extra_availability" ? 0 : booked.filter((s) => time(s.start_time) < time(e.end_time) && time(s.end_time) > time(e.start_time)).length,
    })),
  };
}

/** Runs as the player under RLS. Slots carry times only, never other players' names. */
export async function getPlayerCalendar(playerId: string, maxAdvanceDays: number, now = new Date()) {
  const supabase = await createClient();
  const today = localDateKey(now);
  const session = "id, start_time, end_time, status, plan, player_package_id, training_locations(name)";
  const [upcoming, past, packages, slots, locations] = await Promise.all([
    supabase.from("training_sessions").select(session).eq("player_id", playerId).in("status", ["scheduled", "pending_approval"]).gt("end_time", now.toISOString()).order("start_time"),
    supabase.from("training_sessions").select(session).eq("player_id", playerId).or(`status.in.(completed,canceled,late_canceled,no_show),end_time.lte.${now.toISOString()}`).order("start_time", { ascending: false }).limit(10),
    supabase.from("player_packages").select("id, status, total_credits, used_credits, reserved_credits, expires_at").eq("player_id", playerId),
    // The database accepts at most 62 days per request.
    Promise.all(
      dateChunks(today, addDaysToKey(today, maxAdvanceDays), 62).map(({ from, to }) => supabase.rpc("get_available_slots", { p_from: from, p_to: to })),
    ),
    supabase.from("training_locations").select("id, name, is_default"),
  ]);
  for (const r of [upcoming, past, packages, ...slots, locations]) if (r.error) throw r.error;
  return {
    upcoming: upcoming.data ?? [],
    past: past.data ?? [],
    packages: (packages.data ?? []).map((p) => ({ ...p, status: p.status as PackageStatus })),
    slots: slots.flatMap((r) => r.data ?? []),
    locations: locations.data ?? [],
  };
}
