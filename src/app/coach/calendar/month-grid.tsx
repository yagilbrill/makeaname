import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { daySegment } from "@/lib/calendar/layout";
import { weekdayNames } from "@/lib/calendar/waiting";
import { cn } from "@/lib/cn";
import type { getCoachWeek } from "@/lib/data/calendar";
import { formatTime, localDateKey } from "@/lib/format";

const SHOWN = 4;
const chip: Record<string, string> = {
  scheduled: "bg-primary text-white hover:bg-primary-strong",
  pending_approval: "bg-warning-soft outline-1 -outline-offset-1 outline-warning",
  completed: "bg-sky",
  no_show: "text-muted line-through outline-1 -outline-offset-1 outline-border-strong",
};

/** Names and times on a computer; a count per day on a phone. Choosing a day opens it in the week view. */
export async function MonthGrid({ days, month, data }: { days: string[]; month: string; data: Awaited<ReturnType<typeof getCoachWeek>> }) {
  const { t, dict, locale } = await getI18n();
  const today = localDateKey(new Date());
  // One pass over the month instead of searching it again for every day.
  const sessionsOn = Map.groupBy(data.sessions, (s) => localDateKey(s.start_time));
  const slotsOn = Map.groupBy(data.slots, (s) => localDateKey(s.slot_start));
  return (
    <div data-testid="month-grid">
      <div className="grid grid-cols-7 border-b-2 border-primary" aria-hidden>
        {weekdayNames(locale).map((n) => {
          const name = n.replace("יום ", "");
          return <span key={n} className="py-2 text-center font-semibold"><span className="lg:hidden">{locale === "he" ? name.slice(0, name === "שבת" ? 3 : 2) : name.slice(0, 3)}</span><span className="hidden lg:inline">{name}</span></span>;
        })}
      </div>
      <ol className="grid grid-cols-7">
        {days.map((key) => {
          const sessions = sessionsOn.get(key) ?? [];
          const free = slotsOn.get(key)?.length ?? 0;
          const off = data.exceptions.find((e) => e.type !== "extra_availability" && daySegment(key, e.start_time, e.end_time));
          const date = `${key.slice(8)}.${key.slice(5, 7)}`;
          return (
            <li key={key} className={cn("relative min-h-20 min-w-0 border-b border-e border-border p-1 first:border-s nth-[7n+1]:border-s lg:min-h-36 lg:p-2", off && "bg-surface-2", !key.startsWith(month) && "bg-surface text-muted")}>
              <Link
                href={`/coach/calendar?day=${key}`}
                aria-current={key === today ? "date" : undefined}
                aria-label={`${date}, ${t("calendar.sessionsOn", { count: sessions.length })}${free ? `, ${t("calendar.freeCount", { count: free })}` : ""}`}
                className="flex items-baseline justify-between gap-1 rounded hover:underline max-lg:absolute max-lg:inset-0 max-lg:flex-col max-lg:items-center max-lg:justify-start max-lg:pt-1.5"
              >
                <span className={cn("text-lg font-bold tabular", key === today && "text-primary underline decoration-4 underline-offset-4")}>{Number(key.slice(8))}</span>
                {sessions.length > 0 && <span className="grid h-7 min-w-7 place-items-center rounded-lg bg-primary px-1 font-bold text-white lg:hidden">{sessions.length}</span>}
                {free > 0 && <span className="hidden text-sm text-muted lg:inline">{t("calendar.freeCount", { count: free })}</span>}
              </Link>
              <div className="mt-1 hidden space-y-1 lg:block">
                {off && <p className="truncate text-sm font-semibold text-info"><bdi>{off.title || (dict.exceptionType as Record<string, string>)[off.type]}</bdi></p>}
                {sessions.slice(0, SHOWN).map((s) => {
                  const name = `${s.players?.first_name ?? ""} ${s.players?.last_name ?? ""}`.trim();
                  return (
                    <Link
                      key={s.id}
                      href={`/coach/calendar?day=${key}&session=${s.id}`}
                      aria-label={`${formatTime(s.start_time, locale)} ${name}, ${(dict.sessionStatus as Record<string, string>)[s.status]}`}
                      className={cn("block truncate rounded px-1.5 py-0.5 text-sm text-fg", chip[s.status])}
                    >
                      <span className="tabular">{formatTime(s.start_time, locale)}</span> <bdi className="font-semibold">{name}</bdi>
                    </Link>
                  );
                })}
                {sessions.length > SHOWN && <p className="text-sm font-semibold">{t("calendar.more", { count: sessions.length - SHOWN })}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
