import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, ChevronLeft, ChevronRight, Clock, X } from "lucide-react";
import { intlLocale } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { requireCoach } from "@/lib/auth/session";
import { isDateKey, monthGridDays, shiftMonth, weekOf } from "@/lib/calendar/layout";
import { cn } from "@/lib/cn";
import { getCoachWeek } from "@/lib/data/calendar";
import { addDaysToKey, localDateKey } from "@/lib/format";
import { ButtonLink } from "@/components/ui/button";
import { BookPanel, SessionPanel } from "./panels";
import { MonthGrid } from "./month-grid";
import { WeekGrid } from "./week-grid";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.calendar") };
}

export default async function CoachCalendarPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const ctx = await requireCoach();
  const { t, locale } = await getI18n();
  const params = await searchParams;
  const today = localDateKey(new Date());
  const day = isDateKey(params.day) ? params.day : today;
  const week = weekOf(day);
  const monthly = params.view === "month";
  const month = day.slice(0, 7);
  const days = monthly ? monthGridDays(month) : week;
  const data = await getCoachWeek(ctx.coach.id, days);
  const session = monthly ? undefined : data.sessions.find((s) => s.id === params.session);
  const booking = !monthly && !session && params.book === "1";
  const time = /^\d{2}:\d{2}$/.test(params.time ?? "") ? params.time : undefined;
  const short = (key: string) => `${key.slice(8)}.${key.slice(5, 7)}`;
  const monthName = new Intl.DateTimeFormat(intlLocale[locale], { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T12:00:00Z`));
  const go = monthly
    ? { back: `/coach/calendar?view=month&day=${shiftMonth(month, -1)}`, on: `/coach/calendar?view=month&day=${shiftMonth(month, 1)}`, now: "/coach/calendar?view=month", isNow: month === today.slice(0, 7) }
    : { back: `/coach/calendar?day=${addDaysToKey(day, -7)}`, on: `/coach/calendar?day=${addDaysToKey(day, 7)}`, now: "/coach/calendar", isNow: week.includes(today) };
  const arrow = "grid size-11 place-items-center rounded-xl border border-primary/40 text-primary transition-colors hover:bg-primary-soft";

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-5xl font-bold leading-none sm:text-6xl">
          {t("nav.calendar")} <bdi className="whitespace-nowrap font-sans text-3xl text-primary tabular sm:text-4xl">{monthly ? monthName : `${short(week[0])}–${short(week[6])}`}</bdi>
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <nav aria-label={t("calendar.view")} className="flex overflow-hidden rounded-xl border border-primary/40">
            {([["week", `/coach/calendar?day=${day}`], ["month", `/coach/calendar?view=month&day=${day}`]] as const).map(([view, href]) => {
              const current = (view === "month") === monthly;
              return <Link key={view} href={href} aria-current={current ? "true" : undefined} className={cn("grid h-11 place-items-center px-4 font-semibold", current ? "bg-primary text-white" : "text-primary hover:bg-primary-soft")}>{t(`calendar.${view}`)}</Link>;
            })}
          </nav>
          <Link href={go.back} aria-label={t(monthly ? "calendar.prevMonth" : "calendar.prevWeek")} className={arrow}><ChevronLeft className="size-5 flip-rtl" aria-hidden /></Link>
          {!go.isNow && <ButtonLink href={go.now} variant="secondary">{t(monthly ? "calendar.thisMonth" : "calendar.thisWeek")}</ButtonLink>}
          <Link href={go.on} aria-label={t(monthly ? "calendar.nextMonth" : "calendar.nextWeek")} className={arrow}><ChevronRight className="size-5 flip-rtl" aria-hidden /></Link>
          <ButtonLink href="/coach/calendar/hours" variant="secondary" icon={<Clock className="size-5" aria-hidden />}>{t("calendar.hours")}</ButtonLink>
          <ButtonLink href={`/coach/calendar?day=${day < today ? today : day}&book=1`} icon={<CalendarPlus className="size-5" aria-hidden />}>{t("calendar.book")}</ButtonLink>
        </div>
      </div>

      <div className={cn("grid gap-8", (session || booking) && "xl:grid-cols-[minmax(0,1fr)_21rem]")}>
        {(session || booking) && (
          <aside data-testid="calendar-panel" className="relative rounded-2xl border border-border-strong p-5 xl:order-2 xl:self-start">
            <Link href={`/coach/calendar?day=${day}`} aria-label={t("common.close")} className="absolute end-2 top-2 grid size-11 place-items-center rounded-lg hover:bg-primary-soft">
              <X className="size-5" aria-hidden />
            </Link>
            <div className="[&_h2]:pe-10">
              {session ? <SessionPanel session={session} /> : <BookPanel coachId={ctx.coach.id} day={day} time={time} playerId={params.player} />}
            </div>
          </aside>
        )}
        {monthly ? <MonthGrid days={days} month={month} data={data} /> : <WeekGrid week={week} day={day} selected={session?.id} data={data} />}
      </div>
    </>
  );
}
