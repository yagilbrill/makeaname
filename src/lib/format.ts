import { intlLocale, type Locale } from "@/i18n/config";

export const APP_TIME_ZONE = "Asia/Jerusalem";

const formatters = new Map<string, Intl.DateTimeFormat>();

/** Shared date formatters: building one is far slower than using it, and calendars format hundreds of times. */
export function dateFormat(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options);
    formatters.set(key, formatter);
  }
  return formatter;
}

export function formatCurrency(amount: number, locale: Locale, currency = "ILS"): string {
  return new Intl.NumberFormat(intlLocale[locale], {
    style: "currency",
    currency,
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(intlLocale[locale]).format(value);
}

/** 15.03.2027 — the Israeli numeric date format, in the business time zone. */
export function formatDate(value: Date | string, locale: Locale, timeZone = APP_TIME_ZONE): string {
  const parts = dateFormat(intlLocale[locale], {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(new Date(value));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("day")}.${get("month")}.${get("year")}`;
}

export function formatTime(value: Date | string, locale: Locale, timeZone = APP_TIME_ZONE): string {
  return dateFormat(intlLocale[locale], {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
}

/** "יום ראשון, 15.03" */
export function formatDayLabel(value: Date | string, locale: Locale, timeZone = APP_TIME_ZONE): string {
  const weekday = dateFormat(intlLocale[locale], { timeZone, weekday: "long" }).format(
    new Date(value),
  );
  const date = formatDate(value, locale, timeZone).slice(0, 5);
  return `${weekday}, ${date}`;
}

export function formatDateTime(value: Date | string, locale: Locale, timeZone = APP_TIME_ZONE): string {
  return `${formatDayLabel(value, locale, timeZone)} ${formatTime(value, locale, timeZone)}`;
}

export function formatRelative(value: Date | string, locale: Locale, now: Date = new Date()): string {
  const diffSeconds = (new Date(value).getTime() - now.getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(intlLocale[locale], { numeric: "auto" });
  const abs = Math.abs(diffSeconds);
  if (abs < 3600) return rtf.format(Math.round(diffSeconds / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diffSeconds / 3600), "hour");
  return rtf.format(Math.round(diffSeconds / 86400), "day");
}

/** Calendar date (YYYY-MM-DD) of an instant in the business time zone. */
export function localDateKey(value: Date | string, timeZone = APP_TIME_ZONE): string {
  return dateFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

/** Offset (ms) of a time zone from UTC at a given instant; DST-aware. */
function zoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = dateFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - instant.getTime();
}

/** UTC instant of a local wall-clock time (YYYY-MM-DD, HH:MM) in the time zone. */
export function zonedDateTime(dateKey: string, time: string, timeZone = APP_TIME_ZONE): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d, hh, mm));
  const offset = zoneOffsetMs(guess, timeZone);
  const result = new Date(guess.getTime() - offset);
  // Re-check in case the offset differs at the actual instant (DST edge).
  const offset2 = zoneOffsetMs(result, timeZone);
  return offset2 === offset ? result : new Date(guess.getTime() - offset2);
}

/** UTC instant of local midnight for a YYYY-MM-DD date in the time zone. */
export function zonedMidnight(dateKey: string, timeZone = APP_TIME_ZONE): Date {
  return zonedDateTime(dateKey, "00:00", timeZone);
}

export function addDaysToKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

/** Day of week (0 = Sunday) of a YYYY-MM-DD key. */
export function dayOfWeek(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Bounds of the business-local day / Sunday-first week / month containing `now`. */
export function periodBounds(
  period: "day" | "week" | "month",
  now: Date = new Date(),
  timeZone = APP_TIME_ZONE,
): { start: Date; end: Date; startKey: string; endKey: string } {
  const todayKey = localDateKey(now, timeZone);
  let startKey = todayKey;
  let endKey = addDaysToKey(todayKey, 1);
  if (period === "week") {
    startKey = addDaysToKey(todayKey, -dayOfWeek(todayKey)); // Sunday first
    endKey = addDaysToKey(startKey, 7);
  } else if (period === "month") {
    startKey = `${todayKey.slice(0, 7)}-01`;
    const [y, m] = startKey.split("-").map(Number);
    endKey = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  }
  return { start: zonedMidnight(startKey, timeZone), end: zonedMidnight(endKey, timeZone), startKey, endKey };
}

export function initials(firstName: string, lastName?: string | null): string {
  return `${firstName.trim().charAt(0)}${(lastName ?? "").trim().charAt(0)}`;
}

/** Joins facts with a dot, isolating each so Hebrew and English parts cannot reorder one another. */
export function joinFacts(parts: (string | null | undefined | false | 0)[]): string {
  return parts.filter((p): p is string => Boolean(p)).map((p) => `\u2068${p}\u2069`).join(" · ");
}
