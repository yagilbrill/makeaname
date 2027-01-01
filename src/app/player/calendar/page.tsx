import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { MapPin } from "lucide-react";
import { intlLocale } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { requirePlayer } from "@/lib/auth/session";
import { canSelfReschedule } from "@/lib/bookings/cancellation";
import { getPlayerCalendar } from "@/lib/data/calendar";
import { getMyWaiting } from "@/lib/data/waiting";
import { APP_TIME_ZONE, formatDate, formatDateTime, formatDayLabel, formatTime, localDateKey } from "@/lib/format";
import { availableCredits, bookingEligibility, isExpired } from "@/lib/packages/credits";
import { ButtonLink } from "@/components/ui/button";
import { CancelSession } from "@/components/player/cancel-session";
import { SessionStatusBadge } from "@/components/coach/status-badges";
import { Waiting } from "./waiting";
import { SlotPicker, type SlotDay } from "./slot-picker";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.myCalendar") };
}

const heading = "font-display text-4xl font-bold leading-none";

export default async function PlayerCalendarPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const ctx = await requirePlayer();
  const { t, dict, locale } = await getI18n();
  const [data, waiting] = await Promise.all([getPlayerCalendar(ctx.player.id, ctx.settings.max_advance_booking_days), getMyWaiting(ctx.player.id)]);
  const requested = (await searchParams).move;
  const now = new Date();
  const moving = data.upcoming.find((s) => s.id === requested && s.status === "scheduled" && canSelfReschedule(new Date(s.start_time), ctx.settings, now));
  const movingPackage = data.packages.find((p) => p.id === moving?.player_package_id);
  const eligibility = bookingEligibility(data.packages, { playerStatus: ctx.player.status, now });
  const left = data.packages.filter((p) => p.status === "active" && !isExpired(p, now)).reduce((n, p) => n + availableCredits(p), 0);

  // Only offer times the player's package really covers.
  const usable = data.slots.filter((s) =>
    moving
      ? !movingPackage?.expires_at || new Date(movingPackage.expires_at) >= new Date(s.slot_end)
      : bookingEligibility(data.packages, { playerStatus: ctx.player.status, sessionEnd: new Date(s.slot_end), now }).eligible,
  );
  const fallback = data.locations.find((l) => l.is_default)?.name ?? null;
  const monthName = (value: string) => new Intl.DateTimeFormat(intlLocale[locale], { month: "long", timeZone: APP_TIME_ZONE }).format(new Date(value));
  // Say what ends the list: the package, or the coach's rule.
  const horizon = new Date(now.getTime() + ctx.settings.max_advance_booking_days * 86_400_000);
  const covering = moving
    ? [movingPackage]
    : data.packages.filter((p) => p.status === "active" && availableCredits(p) > 0 && !isExpired(p, now));
  const packageEnd = covering.map((p) => p?.expires_at).filter((v): v is string => Boolean(v)).sort().at(-1);
  const limit = packageEnd && new Date(packageEnd) < horizon
    ? t("calendar.untilPackage", { date: formatDate(packageEnd, locale) })
    : t("calendar.untilHorizon", { date: formatDate(horizon, locale) });
  const days: SlotDay[] = [];
  for (const s of usable) {
    const key = localDateKey(s.slot_start);
    let entry = days.find((d) => d.key === key);
    if (!entry) {
      const [weekday, date] = formatDayLabel(s.slot_start, locale).split(", ");
      entry = { key, weekday: weekday.replace("יום ", ""), date, month: monthName(s.slot_start), slots: [] };
      days.push(entry);
    }
    entry.slots.push({ start: s.slot_start, time: formatTime(s.slot_start, locale), place: data.locations.find((l) => l.id === s.location_id)?.name ?? fallback });
  }

  return (
    <div className="space-y-10">
      <section className="band -mt-6 bg-sky py-7 md:-mt-8 md:py-10">
        <h1 className="font-display text-5xl font-bold leading-none sm:text-6xl">{t("calendar.upcoming")}</h1>
        {data.upcoming.length === 0 && <p className="mt-4 text-lg">{t("calendar.noUpcoming")}</p>}
        <ul className="mt-4 divide-y divide-primary/30" data-testid="my-sessions">
          {data.upcoming.map((s) => {
            const canMove = s.status === "scheduled" && canSelfReschedule(new Date(s.start_time), ctx.settings, now);
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-4">
                <time dateTime={s.start_time} className="text-5xl font-bold leading-none text-primary tabular">{formatTime(s.start_time, locale)}</time>
                <div className="min-w-44 flex-1">
                  <p className="text-xl font-bold">{formatDayLabel(s.start_time, locale)}</p>
                  {s.training_locations && <p className="flex items-center gap-1.5"><MapPin className="size-4 shrink-0" aria-hidden />{s.training_locations.name}</p>}
                  {s.plan && <p dir="auto">{s.plan}</p>}
                  {s.status === "pending_approval" && <p className="font-semibold">{t("calendar.waitingApproval")}</p>}
                  {s.status === "scheduled" && !canMove && <p className="text-sm">{t("calendar.tooLate", { hours: ctx.settings.cancellation_window_hours })}</p>}
                </div>
                {s.status === "scheduled" && (
                  <div className="flex flex-wrap items-start gap-2">
                    {canMove && <ButtonLink href={`/player/calendar?move=${s.id}#book`} size="sm" variant="secondary">{t("calendar.move")}</ButtonLink>}
                    <CancelSession sessionId={s.id} startTime={s.start_time} windowHours={ctx.settings.cancellation_window_hours} policy={ctx.settings.late_cancellation_policy} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section id="book" className="scroll-mt-24">
        <h2 className={heading}>{moving ? t("calendar.move") : t("calendar.bookTitle")}</h2>
        {moving && (
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <p className="text-lg">{t("calendar.movingFrom", { when: formatDateTime(moving.start_time, locale) })}</p>
            <ButtonLink href="/player/calendar" size="sm" variant="secondary">{t("calendar.keepTime")}</ButtonLink>
          </div>
        )}
        <div className="mt-5">
          {moving || eligibility.eligible
            ? <SlotPicker days={days} limit={limit} left={left} movingId={moving?.id ?? null} requestKey={randomUUID()} />
            : <p className="text-lg">{dict.eligibility[eligibility.reason]}</p>}
        </div>
      </section>

      {!moving && (eligibility.eligible || waiting) && <Waiting entry={waiting} />}

      {data.past.length > 0 && (
        <section>
          <h2 className={heading}>{t("calendar.past")}</h2>
          <ul className="mt-2">
            {data.past.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-4 border-b border-border py-3">
                <span><span className="font-semibold">{formatDate(s.start_time, locale)}</span> <span className="text-muted tabular">{formatTime(s.start_time, locale)}</span></span>
                <SessionStatusBadge status={s.status} dict={dict} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
