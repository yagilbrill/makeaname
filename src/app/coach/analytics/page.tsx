import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { intlLocale } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { lastMonths, parsePeriod, PERIODS, summarize } from "@/lib/analytics";
import { requireCoach } from "@/lib/auth/session";
import { cn } from "@/lib/cn";
import { getActivePlayers, getPaidPayments, getPeriodSessions } from "@/lib/data/analytics";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import { buttonClasses } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Columns } from "./columns";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.analytics") };
}

const heading = "font-display text-4xl font-bold leading-none";
const th = "py-2 pe-4 text-start font-semibold";
const td = "py-2.5 pe-4 tabular";

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const ctx = await requireCoach();
  const { t, locale } = await getI18n();
  const period = parsePeriod((await searchParams).months);
  const [payments, sessions, players] = await Promise.all([
    getPaidPayments(ctx.coach.id, period), getPeriodSessions(ctx.coach.id, period), getActivePlayers(ctx.coach.id),
  ]);
  const months = lastMonths(period);
  const s = summarize(months, payments, sessions);
  const monthName = (key: string, style: "short" | "long") =>
    new Intl.DateTimeFormat(intlLocale[locale], { month: style, year: style === "long" ? "numeric" : undefined, timeZone: "UTC" }).format(new Date(`${key}-01T12:00:00Z`));
  const compact = new Intl.NumberFormat(intlLocale[locale], { notation: "compact", maximumFractionDigits: 1 });
  const activity = players
    .map((p) => ({ id: p.id, name: `${p.first_name} ${p.last_name}`, ...(s.byPlayer.get(p.id) ?? { held: 0, canceled: 0, noShow: 0, last: null }) }))
    .sort((a, b) => b.held - a.held || a.name.localeCompare(b.name, locale));
  const most = Math.max(...activity.map((p) => p.held), 1);
  const stats = [
    [t("analytics.income"), formatCurrency(s.income, locale)],
    [t("analytics.held"), formatNumber(s.held, locale)],
    [t("analytics.attendance"), s.attendance === null ? t("common.emptyValue") : `${s.attendance}%`],
    [t("analytics.trained"), formatNumber(s.trained, locale)],
  ];

  return (
    <>
      <PageHeader title={t("nav.analytics")} subtitle={t("analytics.hint")} />
      <nav className="mb-8 flex flex-wrap gap-2" aria-label={t("analytics.period")}>
        {PERIODS.map((p) => (
          <Link
            key={p}
            href={`/coach/analytics?months=${p}`}
            aria-current={period === p ? "true" : undefined}
            className={cn("rounded-lg border px-3 py-2 font-semibold", period === p ? "border-primary bg-primary text-white" : "border-border-strong hover:bg-primary-soft")}
          >
            {t("analytics.months", { count: p })}
          </Link>
        ))}
      </nav>

      <dl className="grid grid-cols-2 gap-x-8 gap-y-6 lg:grid-cols-4" data-testid="totals">
        {stats.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd className="text-3xl font-bold text-primary sm:text-4xl"><bdi>{value}</bdi></dd></div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-muted">{t("analytics.attendanceHint")}</p>
      {s.unmarked > 0 && <p className="mt-2 font-semibold text-warning">{t("analytics.unmarked", { count: s.unmarked })}</p>}

      <div className="mt-12 grid gap-12 lg:grid-cols-2">
        <section>
          <h2 className={cn(heading, "mb-6")}>{t("analytics.incomeByMonth")}</h2>
          <Columns title={t("analytics.incomeByMonth")} columns={s.rows.map((r) => ({
            key: r.month, label: monthName(r.month, "short"), value: r.income, cap: r.income ? compact.format(r.income) : "0", detail: `${monthName(r.month, "long")}: ${formatCurrency(r.income, locale)}`,
          }))} />
        </section>
        <section>
          <h2 className={cn(heading, "mb-6")}>{t("analytics.heldByMonth")}</h2>
          <Columns title={t("analytics.heldByMonth")} columns={s.rows.map((r) => ({
            key: r.month, label: monthName(r.month, "short"), value: r.held, cap: String(r.held), detail: `${monthName(r.month, "long")}: ${t("calendar.sessionsOn", { count: r.held })}`,
          }))} />
        </section>
      </div>

      <details className="mt-8">
        <summary className="w-fit py-2 font-semibold text-primary underline underline-offset-4">{t("analytics.asTable")}</summary>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem]">
            <thead><tr className="border-b-2 border-primary">
              {[t("analytics.month"), t("analytics.income"), t("analytics.held"), t("analytics.canceled"), t("analytics.late"), t("analytics.noShow")].map((h) => <th key={h} scope="col" className={th}>{h}</th>)}
            </tr></thead>
            <tbody>
              {[...s.rows].reverse().map((r) => (
                <tr key={r.month} className="border-b border-border">
                  <th scope="row" className={th}>{monthName(r.month, "long")}</th>
                  <td className={td}>{formatCurrency(r.income, locale)}</td><td className={td}>{r.held}</td><td className={td}>{r.canceled}</td><td className={td}>{r.late}</td><td className={td}>{r.noShow}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      <section className="mt-12">
        <h2 className={heading}>{t("analytics.activity")}</h2>
        <ul className="mt-3" data-testid="activity">
          {activity.map((p) => (
            <li key={p.id} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 border-b border-border py-3 md:grid-cols-[12rem_1fr_15rem]">
              <Link href={`/coach/players/${p.id}?tab=sessions`} className="text-lg font-bold hover:underline"><bdi>{p.name}</bdi></Link>
              <div className="col-span-2 row-start-2 flex items-center gap-3 md:col-span-1 md:row-start-auto">
                <span className="h-3 rounded-e-[4px] bg-primary" style={{ width: `${(p.held / most) * 82}%` }} aria-hidden />
                <span className="font-bold tabular" aria-label={t("calendar.sessionsOn", { count: p.held })}>{p.held}</span>
              </div>
              <div className="text-end text-sm text-muted">
                <p>{p.last ? t("analytics.last", { date: formatDate(p.last, locale) }) : t("analytics.none")}</p>
                {p.canceled + p.noShow > 0 && <p>{t("analytics.missed", { canceled: p.canceled, noShow: p.noShow })}</p>}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-12">
        <h2 className={heading}>{t("analytics.export")}</h2>
        <p className="mt-2">{t("analytics.exportHint", { count: period })}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {(["payments", "sessions"] as const).map((type) => (
            <a key={type} href={`/coach/analytics/export?type=${type}&months=${period}`} download className={buttonClasses("secondary")}>
              <Download className="size-5" aria-hidden />{t(`analytics.export_${type}`)}
            </a>
          ))}
        </div>
      </section>
    </>
  );
}
