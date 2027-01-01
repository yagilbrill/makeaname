import type { Metadata } from "next";
import Link from "next/link";
import { LayoutGrid, Rows3, Search, UserPlus, Users } from "lucide-react";
import { getI18n } from "@/i18n/server";
import type { TranslationKey } from "@/i18n/translate";
import { requireCoach } from "@/lib/auth/session";
import { filterPlayers, listPlayers, PLAYER_FILTERS, type PlayerFilter } from "@/lib/data/players";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Shirt } from "@/components/ui/shirt";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { PackageStatusBadge, PaymentStatusBadge, PlayerStatusBadge } from "@/components/coach/status-badges";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("players.title") };
}

const filterLabels: Record<PlayerFilter, TranslationKey> = {
  active: "players.filterActive",
  inactive: "players.filterInactive",
  expired: "players.filterExpired",
  low_balance: "players.filterLowBalance",
  open_payments: "players.filterOpenPayments",
  no_upcoming: "players.filterNoUpcoming",
};

export default async function PlayersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const ctx = await requireCoach();
  const { t, dict, locale } = await getI18n();
  const params = await searchParams;
  const filter = (PLAYER_FILTERS as readonly string[]).includes(params.filter ?? "") ? (params.filter as PlayerFilter) : null;
  const query = params.q?.slice(0, 100) ?? null;
  const view = params.view === "table" ? "table" : "cards";

  const all = await listPlayers(ctx.coach.id, ctx.settings);
  const rows = filterPlayers(all, filter, query);

  const href = (next: Partial<Record<"filter" | "q" | "view", string | null>>) => {
    const merged = { filter, q: query, view, ...next };
    const sp = new URLSearchParams();
    if (merged.filter) sp.set("filter", merged.filter);
    if (merged.q) sp.set("q", merged.q);
    if (merged.view && merged.view !== "cards") sp.set("view", merged.view);
    const s = sp.toString();
    return `/coach/players${s ? `?${s}` : ""}`;
  };
  const dash = t("common.emptyValue");

  return (
    <>
      <PageHeader
        title={t("players.title")}
        subtitle={t("players.subtitle", { count: all.length })}
        actions={
          <>
          <ButtonLink href="/coach/players/new" icon={<UserPlus className="size-5" aria-hidden />}>{t("manage.addPlayer")}</ButtonLink>
          <div className="flex rounded-lg border border-border-strong p-1">
            {(["cards", "table"] as const).map((v) => (
              <Link
                key={v}
                href={href({ view: v })}
                aria-current={view === v ? "true" : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm",
                  view === v ? "bg-primary text-white" : "hover:bg-primary-soft",
                )}
              >
                {v === "cards" ? <LayoutGrid className="size-4" /> : <Rows3 className="size-4" />}
                {v === "cards" ? t("players.viewCards") : t("players.viewTable")}
              </Link>
            ))}
          </div>
          </>
        }
      />

      <form role="search" className="mb-4" action="/coach/players">
        {filter && <input type="hidden" name="filter" value={filter} />}
        {view !== "cards" && <input type="hidden" name="view" value={view} />}
        <label className="relative block">
          <span className="sr-only">{t("common.search")}</span>
          <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-subtle" aria-hidden />
          <input
            type="search"
            name="q"
            defaultValue={query ?? ""}
            placeholder={t("players.searchPlaceholder")}
            className="h-12 w-full rounded-lg border border-border-strong bg-bg ps-10 pe-4 placeholder:text-subtle focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/25"
          />
        </label>
      </form>

      <nav className="mb-6 flex flex-wrap gap-2" aria-label={t("common.all")}>
        <Link
          href={href({ filter: null })}
          className={cn("rounded-lg border px-3 py-2 font-semibold", !filter ? "border-primary bg-primary text-white" : "border-border-strong hover:bg-primary-soft")}
        >
          {t("common.all")}
        </Link>
        {PLAYER_FILTERS.map((f) => (
          <Link
            key={f}
            href={href({ filter: f })}
            className={cn("rounded-lg border px-3 py-2 font-semibold", filter === f ? "border-primary bg-primary text-white" : "border-border-strong hover:bg-primary-soft")}
          >
            {t(filterLabels[f])}
          </Link>
        ))}
      </nav>

      {all.length === 0 ? (
        <Card>
          <EmptyState icon={<Users className="size-5" />} title={t("players.emptyTitle")} body={t("players.emptyBody")} />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon={<Search className="size-5" />} title={t("players.noResults")} />
        </Card>
      ) : view === "cards" ? (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" data-testid="player-cards">
          {rows.map((p) => (
            <li key={p.id}>
              <Card className="h-full p-5">
                <div className="flex items-start gap-3">
                  {p.remaining === null || !(p.packageStatus === "active" || p.packageStatus === "low_balance") ? (
                    <Avatar firstName={p.firstName} lastName={p.lastName} size="lg" />
                  ) : (
                    <Shirt value={p.remaining} label={t("coachDashboard.shirtLabel", { count: p.remaining })} className="w-16 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <Link href={`/coach/players/${p.id}`} className="block truncate text-lg font-bold hover:underline">{p.firstName} {p.lastName}</Link>
                    <p className="truncate text-sm text-muted">
                      {[p.position, p.level ? (dict.levels as Record<string, string>)[p.level] : null].filter(Boolean).join(" · ") || dash}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <PlayerStatusBadge status={p.status} dict={dict} />
                      {p.packageStatus && <PackageStatusBadge status={p.packageStatus} dict={dict} />}
                    </div>
                  </div>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-4 text-sm">
                  <div>
                    <dt className="text-xs text-muted">{t("players.colPackage")}</dt>
                    <dd className="truncate font-medium">{p.packageName ?? t("players.noPackage")}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">{t("players.colRemaining")}</dt>
                    <dd className="font-medium tabular">{p.remaining ?? dash}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">{t("players.colNext")}</dt>
                    <dd className="font-medium">{p.nextSession ? formatDateTime(p.nextSession, locale) : dash}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">{t("players.colPayment")}</dt>
                    <dd><PaymentStatusBadge status={p.paymentStatus} dict={dict} /></dd>
                  </div>
                </dl>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-sm" data-testid="player-table">
            <thead>
              <tr className="border-b border-border text-start text-xs text-muted">
                {(["colName", "colPhone", "colStatus", "colPackage", "colRemaining", "colExpires", "colNext", "colPayment", "colLast"] as const).map((c) => (
                  <th key={c} scope="col" className="px-4 py-3 text-start font-medium">{t(`players.${c}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((p) => (
                <tr key={p.id} className="hover:bg-surface/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar firstName={p.firstName} lastName={p.lastName} size="sm" />
                      <div>
                        <Link href={`/coach/players/${p.id}`} className="font-semibold hover:underline">{p.firstName} {p.lastName}</Link>
                        <p className="text-xs text-muted" dir="ltr">{p.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 tabular" dir="ltr">{p.phone ?? dash}</td>
                  <td className="px-4 py-3"><PlayerStatusBadge status={p.status} dict={dict} /></td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col items-start gap-1">
                      <span>{p.packageName ?? t("players.noPackage")}</span>
                      {p.packageStatus && <PackageStatusBadge status={p.packageStatus} dict={dict} />}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-semibold tabular">{p.remaining ?? dash}</td>
                  <td className="px-4 py-3 tabular">{p.expiresAt ? formatDate(p.expiresAt, locale) : dash}</td>
                  <td className="px-4 py-3">{p.nextSession ? formatDateTime(p.nextSession, locale) : dash}</td>
                  <td className="px-4 py-3"><PaymentStatusBadge status={p.paymentStatus} dict={dict} /></td>
                  <td className="px-4 py-3 tabular">{p.lastSession ? formatDate(p.lastSession, locale) : dash}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
