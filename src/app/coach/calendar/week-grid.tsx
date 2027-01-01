import type { CSSProperties } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { cn } from "@/lib/cn";
import { daySegment, hourRange, timeToMinutes } from "@/lib/calendar/layout";
import type { getCoachWeek } from "@/lib/data/calendar";
import { dayOfWeek, formatTime, localDateKey } from "@/lib/format";

const HOUR = 64;

const sessionStyle: Record<string, string> = {
  scheduled: "bg-primary text-white hover:bg-primary-strong",
  pending_approval: "border-2 border-warning bg-warning-soft text-fg",
  completed: "bg-sky text-fg",
  no_show: "border border-border-strong bg-bg text-muted line-through",
};

/** Seven columns on a computer; only the chosen day on smaller screens. */
export async function WeekGrid({
  week, day, selected, data,
}: {
  week: string[];
  day: string;
  selected?: string;
  data: Awaited<ReturnType<typeof getCoachWeek>>;
}) {
  const { t, dict, locale } = await getI18n();
  const today = localDateKey(new Date());
  const nowMinutes = timeToMinutes(formatTime(new Date(), "en"));

  const days = week.map((key) => {
    const on = <T extends { start_time: string; end_time: string }>(rows: T[]) =>
      rows.flatMap((row) => {
        const seg = daySegment(key, row.start_time, row.end_time);
        return seg ? [{ ...row, ...seg }] : [];
      });
    const exceptions = on(data.exceptions);
    return {
      key,
      open: [
        ...data.rules
          .filter((r) => r.day_of_week === dayOfWeek(key) && (!r.valid_from || r.valid_from <= key) && (!r.valid_until || r.valid_until >= key))
          .map((r) => ({ from: timeToMinutes(r.start_time), to: timeToMinutes(r.end_time) })),
        ...exceptions.filter((e) => e.type === "extra_availability"),
      ],
      blocked: exceptions.filter((e) => e.type !== "extra_availability"),
      sessions: on(data.sessions),
      slots: on(data.slots.map((s) => ({ start_time: s.slot_start, end_time: s.slot_end }))),
    };
  });
  const { first, last } = hourRange(days.flatMap((d) => [...d.open, ...d.sessions]));
  const place = (from: number, to: number) => {
    const top = Math.max(from, first * 60);
    const bottom = Math.min(to, last * 60);
    return bottom > top ? { top: ((top - first * 60) / 60) * HOUR, height: ((bottom - top) / 60) * HOUR } : null;
  };
  // Small screens show one day, so skip the hours that day does not use.
  const shown = days.find((d) => d.key === day)!;
  const used = [...shown.open, ...shown.sessions];
  const own = hourRange(used);
  const dayFirst = Math.max(first, own.first);
  const dayLast = Math.min(last, Math.max(own.last, dayFirst + 1));
  const crop = { "--skip": `${(first - dayFirst) * HOUR}px`, "--day-height": `${(dayLast - dayFirst) * HOUR}px` } as CSSProperties;
  const hours = Array.from({ length: last - first }, (_, i) => first + i);

  return (
    <div>
      <div className="grid grid-cols-7 lg:ps-12">
        {days.map((d) => {
          const live = d.sessions.length;
          const date = new Date(`${d.key}T12:00:00Z`);
          const weekday = (style: "long" | "short") => new Intl.DateTimeFormat(locale === "he" ? "he-IL" : "en-GB", { weekday: style, timeZone: "UTC" }).format(date);
          return (
            <Link
              key={d.key}
              href={`/coach/calendar?day=${d.key}`}
              aria-current={d.key === day ? "date" : undefined}
              aria-label={`${weekday("long")} ${d.key.slice(8)}.${d.key.slice(5, 7)}, ${t("calendar.sessionsOn", { count: live })}`}
              className={cn(
                "flex flex-col items-center rounded-t-lg py-2 hover:bg-primary-soft",
                d.key === day && "max-lg:bg-sky max-lg:hover:bg-sky",
              )}
            >
              <span className="text-sm font-semibold">
                <span className="sm:hidden">{weekday("short").replace("יום ", "")}</span>
                <span className="hidden sm:inline">{weekday("long").replace("יום ", "")}</span>
              </span>
              <span className={cn("text-2xl font-bold leading-none tabular", d.key === today && "text-primary underline decoration-4 underline-offset-4")}>
                {Number(d.key.slice(8))}
              </span>
              <span className={cn("mt-2 text-xs tabular", live === 0 && "invisible")} aria-hidden>{live}</span>
            </Link>
          );
        })}
      </div>

      {used.length === 0 && <p className="border-t-2 border-primary py-6 text-lg lg:hidden">{t("calendar.closed")}</p>}
      <div
        className={cn("overflow-hidden border-t-2 border-primary max-lg:h-[var(--day-height)]", used.length === 0 && "hidden lg:block")}
        style={crop}
        data-testid="week-grid"
      >
      <div className="grid grid-cols-[3rem_1fr] max-lg:mt-[var(--skip)] lg:grid-cols-[3rem_repeat(7,minmax(0,1fr))]">
        <div aria-hidden className="relative" style={{ height: hours.length * HOUR }}>
          {hours.map((h, i) => (
            <span key={h} className="absolute start-0 pt-1 text-sm text-muted tabular" style={{ top: i * HOUR }}>{String(h).padStart(2, "0")}:00</span>
          ))}
        </div>
        {days.map((d) => (
          <div
            key={d.key}
            className={cn("relative border-s border-border bg-surface-2/70", d.key !== day && "hidden lg:block")}
            style={{ height: hours.length * HOUR }}
          >
            {d.open.map((w, i) => <div key={i} className="absolute inset-x-0 bg-bg" style={place(w.from, w.to) ?? { display: "none" }} />)}
            {hours.map((h, i) => <div key={h} aria-hidden className="absolute inset-x-0 border-t border-border" style={{ top: i * HOUR }} />)}
            {d.blocked.map((b) => {
              const box = place(b.from, b.to);
              return box && (
                <div key={b.id} className="absolute inset-x-0 overflow-hidden bg-surface-2 p-2 text-sm font-semibold text-info" style={box}>
                  <span dir="auto">{b.title || (dict.exceptionType as Record<string, string>)[b.type]}</span>
                </div>
              );
            })}
            {d.slots.map((s) => {
              const box = place(s.from, s.to);
              const time = formatTime(s.start_time, locale);
              return box && (
                <Link
                  key={s.start_time}
                  href={`/coach/calendar?day=${d.key}&time=${time}&book=1`}
                  aria-label={t("calendar.bookAt", { time })}
                  className="absolute inset-x-1 flex items-start gap-1 rounded-lg border border-dashed border-border-strong bg-bg p-1.5 text-sm font-semibold text-primary hover:border-solid hover:bg-primary-soft"
                  style={box}
                >
                  <Plus className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span className="tabular">{time}</span>
                </Link>
              );
            })}
            {d.sessions.map((s) => {
              const box = place(s.from, s.to);
              const name = `${s.players?.first_name ?? ""} ${s.players?.last_name ?? ""}`.trim();
              return box && (
                <Link
                  key={s.id}
                  href={`/coach/calendar?day=${d.key}&session=${s.id}`}
                  aria-current={s.id === selected ? "true" : undefined}
                  aria-label={`${formatTime(s.start_time, locale)} ${name}, ${(dict.sessionStatus as Record<string, string>)[s.status]}`}
                  className={cn(
                    "absolute inset-x-1 min-h-6 overflow-hidden rounded-lg px-2 py-1 leading-tight transition-colors",
                    sessionStyle[s.status],
                    s.id === selected && "outline-3 outline-offset-1 outline-info",
                  )}
                  style={box}
                >
                  <span className="block text-sm tabular">{formatTime(s.start_time, locale)}</span>
                  <span className="block truncate font-bold"><bdi>{name}</bdi></span>
                </Link>
              );
            })}
            {d.key === today && nowMinutes >= first * 60 && nowMinutes <= last * 60 && (
              <div aria-hidden className="pointer-events-none absolute inset-x-0 border-t-2 border-danger" style={{ top: ((nowMinutes - first * 60) / 60) * HOUR }} />
            )}
          </div>
        ))}
      </div>
      </div>
    </div>
  );
}
