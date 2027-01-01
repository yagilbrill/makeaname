import "server-only";
import { matchesWaiting } from "@/lib/calendar/waiting";
import { addDaysToKey, localDateKey } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

const LIVE = ["active", "notified"];
const FIELDS = "id, player_id, preferred_days, preferred_time_start, preferred_time_end, notes, last_notified_at, created_at";

/** Everyone waiting, longest first, each with up to three free times that suit them in the next two weeks. */
export async function getWaitingList(coachId: string, now = new Date()) {
  const supabase = await createClient();
  const today = localDateKey(now);
  const [entries, slots] = await Promise.all([
    supabase.from("waiting_list").select(`${FIELDS}, players(first_name, last_name)`).eq("coach_id", coachId).in("status", LIVE).order("created_at"),
    supabase.rpc("get_available_slots", { p_from: today, p_to: addDaysToKey(today, 14) }),
  ]);
  for (const r of [entries, slots]) if (r.error) throw r.error;
  return (entries.data ?? []).map((e) => ({
    ...e,
    free: (slots.data ?? []).filter((s) => matchesWaiting(e, s.slot_start, s.slot_end)).slice(0, 3).map((s) => s.slot_start),
  }));
}

export async function getMyWaiting(playerId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("waiting_list").select(FIELDS).eq("player_id", playerId).in("status", LIVE).maybeSingle();
  if (error) throw error;
  return data;
}
