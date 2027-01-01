import { addDaysToKey, dayOfWeek, formatTime, localDateKey } from "@/lib/format";

const DAY = 24 * 60;
const KEY = /^\d{4}-\d{2}-\d{2}$/;

export function isDateKey(value: string | undefined): value is string {
  return Boolean(value && KEY.test(value) && !Number.isNaN(Date.parse(value)) && addDaysToKey(value, 0) === value);
}

/** The seven dates of the Sunday-first week that contains `dayKey`. */
export function weekOf(dayKey: string): string[] {
  const first = addDaysToKey(dayKey, -dayOfWeek(dayKey));
  return Array.from({ length: 7 }, (_, i) => addDaysToKey(first, i));
}

/** Whole Sunday-first weeks that cover the month (YYYY-MM). */
export function monthGridDays(month: string): string[] {
  const days: string[] = [];
  let week = weekOf(`${month}-01`);
  do {
    days.push(...week);
    week = weekOf(addDaysToKey(week[6], 1));
  } while (week[0].startsWith(month));
  return days;
}

/** The first day of the month `step` months away from YYYY-MM. */
export function shiftMonth(month: string, step: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + step, 1)).toISOString().slice(0, 10);
}

/** Splits an inclusive date range into parts of at most `size` days. */
export function dateChunks(from: string, to: string, size: number): { from: string; to: string }[] {
  const chunks: { from: string; to: string }[] = [];
  for (let start = from; start <= to; start = addDaysToKey(start, size)) {
    const end = addDaysToKey(start, size - 1);
    chunks.push({ from: start, to: end < to ? end : to });
  }
  return chunks;
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** The part of [start, end) on one local day, as wall-clock minutes. Null when it misses that day. */
export function daySegment(dayKey: string, start: string, end: string): { from: number; to: number } | null {
  const startKey = localDateKey(start);
  const endKey = localDateKey(end);
  if (startKey > dayKey || endKey < dayKey) return null;
  const from = startKey < dayKey ? 0 : timeToMinutes(formatTime(start, "en"));
  const to = endKey > dayKey ? DAY : timeToMinutes(formatTime(end, "en"));
  return to > from ? { from, to } : null;
}

/** Whole hours to draw: covers everything given, and at least 08:00-20:00 when there is nothing. */
export function hourRange(segments: { from: number; to: number }[]): { first: number; last: number } {
  if (segments.length === 0) return { first: 8, last: 20 };
  const first = Math.floor(Math.min(...segments.map((s) => s.from)) / 60);
  const last = Math.ceil(Math.max(...segments.map((s) => s.to)) / 60);
  return { first, last: Math.max(last, Math.min(24, first + 6)) };
}
