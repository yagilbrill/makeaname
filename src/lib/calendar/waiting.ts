import { dayOfWeek, formatTime, localDateKey } from "@/lib/format";

export interface WaitingPreference {
  preferred_days: number[];
  preferred_time_start: string | null;
  preferred_time_end: string | null;
}

/** Same rule as private.waiting_matches() in the database. No days chosen means any day. */
export function matchesWaiting(p: WaitingPreference, start: string, end: string): boolean {
  if (p.preferred_days.length > 0 && !p.preferred_days.includes(dayOfWeek(localDateKey(start)))) return false;
  if (p.preferred_time_start && formatTime(start, "he") < p.preferred_time_start.slice(0, 5)) return false;
  return !(p.preferred_time_end && formatTime(end, "he") > p.preferred_time_end.slice(0, 5));
}

/** Weekday names from Sunday. */
export function weekdayNames(locale: "he" | "en"): string[] {
  const format = new Intl.DateTimeFormat(locale === "he" ? "he-IL" : "en-GB", { weekday: "long", timeZone: "UTC" });
  // 2027-01-03 is a Sunday; only the weekday name is used.
  return Array.from({ length: 7 }, (_, i) => format.format(new Date(Date.UTC(2027, 0, 3 + i))));
}
