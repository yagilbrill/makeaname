import type { Metadata } from "next";
import Link from "next/link";
import { getI18n } from "@/i18n/server";
import type { TranslationKey } from "@/i18n/translate";
import { requireCoach } from "@/lib/auth/session";
import { getCoachDashboard, percentChange, type ActionItem, type ActionItemKind, type TodaySession } from "@/lib/data/coach-dashboard";
import { formatCurrency, formatDate, formatDateTime, formatDayLabel, formatTime, localDateKey } from "@/lib/format";
import { cn } from "@/lib/cn";
import { PLAYER_CAPACITY_TARGET } from "@/lib/settings/defaults";
import { buttonClasses } from "@/components/ui/button";
import { Shirt } from "@/components/ui/shirt";
import { SessionStatusBadge } from "@/components/coach/status-badges";
import { SessionQuickActions } from "@/components/coach/session-quick-actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("coachDashboard.title") };
}

const VISIBLE_ACTIONS = 5;

const actionLabels: Record<Exclude<ActionItemKind, "inactive">, TranslationKey> = {
  no_credits: "coachDashboard.actionNoCredits",
  expiring: "coachDashboard.actionExpiring",
  expired: "coachDashboard.actionExpired",
  unpaid: "coachDashboard.actionUnpaid",
  failed_payment: "coachDashboard.actionFailedPayment",
  no_plan: "coachDashboard.actionNoPlan",
  no_feedback: "coachDashboard.actionNoFeedback",
  canceled: "coachDashboard.actionCanceled",
  pending_approval: "coachDashboard.actionPendingApproval",
};

/** Where each item is handled, and what the button says. */
function actionTarget(item: ActionItem): { href: string; label: TranslationKey } {
  const base = `/coach/players/${item.playerId}`;
  switch (item.kind) {
    case "no_credits": return { href: `${base}?tab=packages`, label: "coachDashboard.doAddPackage" };
    case "expired":
    case "expiring": return { href: `${base}?tab=packages`, label: "coachDashboard.doRenew" };
    case "unpaid":
    case "failed_payment": return { href: `${base}?tab=payments`, label: "coachDashboard.doPayment" };
    case "no_feedback": return { href: item.sessionId ? `/coach/sessions/${item.sessionId}` : base, label: "training.writeSummary" };
    case "no_plan": return { href: item.at ? `/coach/calendar?day=${localDateKey(item.at)}` : base, label: "coachDashboard.doView" };
    case "pending_approval": return { href: "/coach/calendar" + (item.at ? `?day=${localDateKey(item.at)}` : ""), label: "coachDashboard.doView" };
    default: return { href: base, label: "coachDashboard.doView" };
  }
}

export default async function CoachDashboardPage() {
  const ctx = await requireCoach();
  const { t, dict, locale } = await getI18n();
  const data = await getCoachDashboard(ctx.coach.id, ctx.settings);
  const { kpis } = data;
  const now = new Date();
  const hasToday = data.today.length > 0;
  const sessions = hasToday ? data.today : data.upcoming;

  const signed = (value: number, suffix = "") => `${value > 0 ? "+" : ""}${value}${suffix}`;
  const revenueDelta = percentChange(kpis.revenueMonth, kpis.revenuePrevMonth);
  const figures: { label: string; value: string | number; note: string; href: string }[] = [
    { label: t("coachDashboard.kpiActivePlayers"), value: kpis.activePlayers, note: t("coachDashboard.capacity", { target: PLAYER_CAPACITY_TARGET }), href: "/coach/players?filter=active" },
    { label: t("coachDashboard.kpiSessionsToday"), value: kpis.sessionsToday, note: t("coachDashboard.remainingToday", { count: kpis.remainingToday }), href: "#today" },
    { label: t("coachDashboard.kpiSessionsWeek"), value: kpis.sessionsWeek, note: `\u2066${signed(kpis.sessionsWeek - kpis.sessionsPrevWeek)}\u2069 ${t("coachDashboard.vsLastWeek")}`, href: "#today" },
    { label: t("coachDashboard.kpiRevenueMonth"), value: formatCurrency(kpis.revenueMonth, locale), note: revenueDelta === null ? "" : `\u2066${signed(revenueDelta, "%")}\u2069 ${t("coachDashboard.vsLastMonth")}`, href: "/coach/payments" },
    { label: t("coachDashboard.kpiOpenPayments"), value: kpis.openPayments, note: t("coachDashboard.openAmount", { amount: formatCurrency(kpis.openPaymentsAmount, locale) }), href: "/coach/payments?status=pending" },
    { label: t("coachDashboard.kpiExpiringPackages"), value: kpis.expiringPackages, note: t("coachDashboard.withinDays", { days: ctx.settings.expiry_reminder_days }), href: "/coach/players?filter=low_balance" },
  ];

  const actionRow = (item: ActionItem, index: number) => {
    const target = actionTarget(item);
    const label = item.kind === "inactive" ? t("coachDashboard.actionInactive", { days: item.meta?.days ?? 0 }) : t(actionLabels[item.kind]);
    const detail =
      item.meta?.amount !== undefined
        ? formatCurrency(Number(item.meta.amount), locale)
        : item.at
          ? item.kind === "expiring" || item.kind === "expired" ? formatDate(item.at, locale) : formatDateTime(item.at, locale)
          : null;
    return (
      <li key={`${item.kind}-${item.playerId}-${index}`} className="flex items-center justify-between gap-4 border-b border-border py-3">
        <div className="min-w-0">
          <p className="truncate text-lg font-bold">{item.playerName}</p>
          <p className={cn("text-sm", item.severity === "danger" ? "font-semibold text-danger" : "text-muted")}>
            {label}{detail && <span className="tabular"> · {detail}</span>}
          </p>
        </div>
        <Link href={target.href} className={buttonClasses(item.severity === "info" ? "secondary" : "primary", "md", "shrink-0")}>
          {t(target.label)}
        </Link>
      </li>
    );
  };

  return (
    <>
      <h1 className="sr-only">{t("coachDashboard.title")}</h1>

      <section id="today" className="band -mt-6 bg-sky py-8 lg:-mt-8 lg:py-10">
        <h2 className="font-display text-5xl font-bold leading-none sm:text-6xl">
          {hasToday ? t("coachDashboard.todaySchedule") : t("coachDashboard.nextSessions")}
        </h2>
        {!hasToday && <p className="mt-2 font-semibold">{t("coachDashboard.noSessionsToday")}</p>}
        {sessions.length > 0 && (
          <ol className="mt-6 grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
            {sessions.map((session) => (
              <SessionSlot key={session.id} session={session} showDay={!hasToday} />
            ))}
          </ol>
        )}
      </section>

      <div className="mt-10 grid gap-x-14 gap-y-12 lg:grid-cols-[1.25fr_1fr]">
        <section>
          <h2 className="font-display text-4xl font-bold leading-none">{t("coachDashboard.sessionsLeft")}</h2>
          <p className="mt-1.5 text-muted">{t("coachDashboard.sessionsLeftHint")}</p>
          {data.balances.length === 0 ? (
            <p className="mt-6 text-muted">{t("coachDashboard.noBalances")}</p>
          ) : (
            <ul className="mt-6 grid grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-4">
              {data.balances.map((b) => (
                <li key={b.playerId}>
                  <Link href={`/coach/players/${b.playerId}?tab=packages`} className="group block text-center">
                    <Shirt
                      value={b.remaining}
                      label={t("coachDashboard.shirtLabel", { count: b.remaining })}
                      className="mx-auto w-full max-w-36 transition-transform duration-300 ease-out group-hover:-translate-y-1.5"
                    />
                    <span className="mt-2 block font-semibold group-hover:underline">{b.playerName}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section id="actions">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-4xl font-bold leading-none">{t("coachDashboard.actionCenter")}</h2>
            {data.actionItems.length > 0 && <span className="text-muted tabular">{t("coachDashboard.itemCount", { count: data.actionItems.length })}</span>}
          </div>
          {data.actionItems.length === 0 ? (
            <p className="mt-6 text-muted">{t("coachDashboard.actionCenterEmpty")}</p>
          ) : (
            <>
              <ul className="mt-3">{data.actionItems.slice(0, VISIBLE_ACTIONS).map(actionRow)}</ul>
              {data.actionItems.length > VISIBLE_ACTIONS && (
                <details className="group">
                  <summary className="w-fit list-none py-4 font-semibold text-primary underline underline-offset-4 group-open:hidden">
                    {t("coachDashboard.showMore", { count: data.actionItems.length - VISIBLE_ACTIONS })}
                  </summary>
                  <ul>{data.actionItems.slice(VISIBLE_ACTIONS).map(actionRow)}</ul>
                </details>
              )}
            </>
          )}
        </section>
      </div>

      <section className="mt-14 border-t-2 border-primary pt-6">
        <h2 className="font-display text-4xl font-bold leading-none">{t("coachDashboard.figures")}</h2>
        <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3 xl:grid-cols-6">
          {figures.map((f) => (
            <li key={f.label}>
              <Link href={f.href} className="group block">
                <span className="block font-semibold group-hover:underline">{f.label}</span>
                <span className="mt-1 block text-2xl font-bold text-primary tabular">{f.value}</span>
                <span className="block text-sm text-muted">{f.note}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );

  function SessionSlot({ session, showDay }: { session: TodaySession; showDay: boolean }) {
    const isLive = session.status === "scheduled" || session.status === "pending_approval";
    const started = new Date(session.start_time) <= now;
    return (
      <li>
        {showDay && <p className="font-semibold">{formatDayLabel(session.start_time, locale)}</p>}
        <time dateTime={session.start_time} className={cn("block text-6xl font-bold leading-none tabular", isLive ? "text-primary" : "text-muted")}>
          {formatTime(session.start_time, locale)}
        </time>
        <Link href={`/coach/players/${session.player_id}`} className="text-xl font-bold hover:underline">
          {session.players ? `${session.players.first_name} ${session.players.last_name}` : t("common.emptyValue")}
        </Link>
        <p>
          {[session.training_locations?.name, t("coachDashboard.until", { time: formatTime(session.end_time, locale) })].filter(Boolean).join(" · ")}
        </p>
        {session.plan && <p className="mt-1 line-clamp-2 text-sm">{session.plan}</p>}
        {(!isLive || session.status === "pending_approval") && <div className="mt-2"><SessionStatusBadge status={session.status} dict={dict} /></div>}
        {isLive && !showDay && <div className="mt-3"><SessionQuickActions sessionId={session.id} canComplete={started} /></div>}
      </li>
    );
  }
}
