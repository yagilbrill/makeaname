import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle, Banknote, CalendarCheck, CalendarDays, CalendarRange, CircleAlert, Clock, Hourglass,
  MapPin, Users,
} from "lucide-react";
import { getI18n } from "@/i18n/server";
import { requireCoach } from "@/lib/auth/session";
import { getCoachDashboard, percentChange, type ActionItem } from "@/lib/data/coach-dashboard";
import { formatCurrency, formatDate, formatDateTime, formatTime } from "@/lib/format";
import { availableCredits } from "@/lib/packages/credits";
import { PLAYER_CAPACITY_TARGET } from "@/lib/settings/defaults";
import { PageHeader } from "@/components/ui/page-header";
import { KpiCard } from "@/components/ui/kpi-card";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressBar } from "@/components/ui/progress";
import { SessionStatusBadge } from "@/components/coach/status-badges";
import { SessionQuickActions } from "@/components/coach/session-quick-actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("coachDashboard.title") };
}

function signed(value: number | null, suffix = "") {
  if (value === null) return "—";
  return `${value > 0 ? "+" : ""}${value}${suffix}`;
}

export default async function CoachDashboardPage() {
  const ctx = await requireCoach();
  const { t, dict, locale } = await getI18n();
  const data = await getCoachDashboard(ctx.coach.id, ctx.settings);
  const { kpis } = data;
  const now = new Date();

  const revenueDelta = percentChange(kpis.revenueMonth, kpis.revenuePrevMonth);
  const weekDelta = kpis.sessionsWeek - kpis.sessionsPrevWeek;

  const actionLabel = (item: ActionItem): string => {
    switch (item.kind) {
      case "no_credits": return t("coachDashboard.actionNoCredits");
      case "expiring": return t("coachDashboard.actionExpiring");
      case "expired": return t("coachDashboard.actionExpired");
      case "unpaid": return t("coachDashboard.actionUnpaid");
      case "failed_payment": return t("coachDashboard.actionFailedPayment");
      case "no_plan": return t("coachDashboard.actionNoPlan");
      case "no_feedback": return t("coachDashboard.actionNoFeedback");
      case "canceled": return t("coachDashboard.actionCanceled");
      case "pending_approval": return t("coachDashboard.actionPendingApproval");
      case "inactive": return t("coachDashboard.actionInactive", { days: item.meta?.days ?? 0 });
    }
  };
  const actionDetail = (item: ActionItem): string | null => {
    if (item.meta?.amount !== undefined) return formatCurrency(Number(item.meta.amount), locale);
    if (!item.at) return null;
    return item.kind === "expiring" || item.kind === "expired" ? formatDate(item.at, locale) : formatDateTime(item.at, locale);
  };

  return (
    <>
      <PageHeader title={t("coachDashboard.title")} subtitle={t("coachDashboard.subtitle")} />

      <section aria-label={t("coachDashboard.title")} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard
          label={t("coachDashboard.kpiActivePlayers")}
          value={kpis.activePlayers}
          icon={<Users className="size-5" />}
          href="/coach/players?filter=active"
          status="good"
          footnote={
            <span className="flex w-40 items-center gap-2">
              <ProgressBar value={(kpis.activePlayers / PLAYER_CAPACITY_TARGET) * 100} />
              <span className="whitespace-nowrap">{t("coachDashboard.capacity", { target: PLAYER_CAPACITY_TARGET })}</span>
            </span>
          }
        />
        <KpiCard
          label={t("coachDashboard.kpiSessionsToday")}
          value={kpis.sessionsToday}
          icon={<CalendarCheck className="size-5" />}
          href="/coach/dashboard#today"
          status={kpis.sessionsToday > 0 ? "good" : "neutral"}
          footnote={t("coachDashboard.remainingToday", { count: kpis.remainingToday })}
        />
        <KpiCard
          label={t("coachDashboard.kpiSessionsWeek")}
          value={kpis.sessionsWeek}
          icon={<CalendarRange className="size-5" />}
          href="/coach/dashboard#today"
          status="neutral"
          delta={{ value: weekDelta, display: signed(weekDelta) }}
          deltaLabel={t("coachDashboard.vsLastWeek")}
        />
        <KpiCard
          label={t("coachDashboard.kpiRevenueMonth")}
          value={formatCurrency(kpis.revenueMonth, locale)}
          icon={<Banknote className="size-5" />}
          href="/coach/dashboard#actions"
          status="good"
          delta={revenueDelta === null ? null : { value: revenueDelta, display: signed(revenueDelta, "%") }}
          deltaLabel={t("coachDashboard.vsLastMonth")}
        />
        <KpiCard
          label={t("coachDashboard.kpiOpenPayments")}
          value={kpis.openPayments}
          icon={<CircleAlert className="size-5" />}
          href="/coach/players?filter=open_payments"
          status={kpis.openPayments > 0 ? "warning" : "good"}
          footnote={t("coachDashboard.openAmount", { amount: formatCurrency(kpis.openPaymentsAmount, locale) })}
        />
        <KpiCard
          label={t("coachDashboard.kpiExpiringPackages")}
          value={kpis.expiringPackages}
          icon={<Hourglass className="size-5" />}
          href="/coach/players?filter=low_balance"
          status={kpis.expiringPackages > 0 ? "warning" : "good"}
          footnote={t("coachDashboard.withinDays", { days: ctx.settings.expiry_reminder_days })}
        />
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-5">
        {/* Today's schedule */}
        <Card className="xl:col-span-3" id="today">
          <CardHeader
            title={t("coachDashboard.todaySchedule")}
            subtitle={formatDate(now, locale)}
            icon={<CalendarDays className="size-5" />}
          />
          <CardBody>
            {data.today.length === 0 ? (
              <EmptyState icon={<CalendarDays className="size-5" />} title={t("coachDashboard.noSessionsToday")} />
            ) : (
              <ol className="relative space-y-3 border-s border-border ps-5">
                {data.today.map((session) => {
                  const player = session.players;
                  const pkg = session.player_packages;
                  const isPast = new Date(session.end_time) < now;
                  const isLive = session.status === "scheduled" || session.status === "pending_approval";
                  return (
                    <li key={session.id} className="relative">
                      <span
                        aria-hidden
                        className={`absolute -start-[1.6rem] top-5 size-3 rounded-full border-2 border-bg ${
                          session.status === "completed" ? "bg-primary" : isLive ? "bg-info" : "bg-subtle"
                        }`}
                      />
                      <div className="rounded-2xl border border-border bg-surface/50 p-4 transition-colors hover:border-border-strong">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            {player && <Avatar firstName={player.first_name} lastName={player.last_name} />}
                            <div>
                              <Link href={`/coach/players?q=${encodeURIComponent(player?.first_name ?? "")}`} className="font-semibold hover:text-primary">
                                {player ? `${player.first_name} ${player.last_name}` : "—"}
                              </Link>
                              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                                <span className="inline-flex items-center gap-1 tabular" dir="ltr">
                                  <Clock className="size-3.5" aria-hidden />
                                  {formatTime(session.start_time, locale)}–{formatTime(session.end_time, locale)}
                                </span>
                                {session.training_locations && (
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="size-3.5" aria-hidden />
                                    {session.training_locations.name}
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {pkg && (
                              <Badge tone={availableCredits(pkg) <= ctx.settings.low_balance_threshold ? "warning" : "neutral"}>
                                {t("coachDashboard.remainingCredits", { count: availableCredits(pkg) })}
                              </Badge>
                            )}
                            <SessionStatusBadge status={session.status} dict={dict} />
                          </div>
                        </div>
                        {session.plan && <p className="mt-3 text-sm text-muted">{session.plan}</p>}
                        {isLive && (
                          <div className="mt-3 border-t border-border pt-3">
                            <SessionQuickActions sessionId={session.id} canComplete={isPast || new Date(session.start_time) <= now} />
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </CardBody>
        </Card>

        {/* Action center */}
        <Card className="xl:col-span-2" id="actions">
          <CardHeader
            title={t("coachDashboard.actionCenter")}
            icon={<AlertTriangle className="size-5" />}
            action={data.actionItems.length > 0 ? <Badge tone="warning">{data.actionItems.length}</Badge> : undefined}
          />
          <CardBody>
            {data.actionItems.length === 0 ? (
              <EmptyState title={t("coachDashboard.actionCenterEmpty")} />
            ) : (
              <ul className="max-h-[34rem] space-y-2 overflow-y-auto pe-1">
                {data.actionItems.map((item, index) => {
                  const detail = actionDetail(item);
                  return (
                    <li key={`${item.kind}-${item.playerId}-${index}`}>
                      <Link
                        href={`/coach/players?q=${encodeURIComponent(item.playerName.split(" ")[0] ?? "")}`}
                        className="flex items-center gap-3 rounded-xl border border-border bg-surface/40 px-3 py-2.5 transition-colors hover:border-border-strong"
                      >
                        <span
                          aria-hidden
                          className={`size-2 shrink-0 rounded-full ${
                            item.severity === "danger" ? "bg-danger" : item.severity === "warning" ? "bg-warning" : "bg-info"
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{item.playerName}</p>
                          <p className="truncate text-xs text-muted">{actionLabel(item)}</p>
                        </div>
                        {detail && <span className="shrink-0 text-xs text-muted tabular">{detail}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
