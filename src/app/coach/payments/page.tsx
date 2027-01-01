import type { Metadata } from "next";
import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { requireCoach } from "@/lib/auth/session";
import { cn } from "@/lib/cn";
import { formatCurrency, formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/page-header";
import { ConfirmPayment } from "@/components/coach/confirm-payment";
import { PaymentStatusBadge } from "@/components/coach/status-badges";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.payments") };
}

const FILTERS = ["pending", "paid", "failed"] as const;
const LIMIT = 200;

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const ctx = await requireCoach();
  const { t, dict, locale } = await getI18n();
  const requested = (await searchParams).status;
  const status = FILTERS.find((f) => f === requested) ?? null;
  const supabase = await createClient();
  let query = supabase
    .from("payments")
    .select("id, amount, method, status, paid_at, notes, created_at, player_id, players(first_name, last_name)")
    .eq("coach_id", ctx.coach.id)
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (status) query = query.eq("status", status);
  const { data: payments, error } = await query;
  if (error) throw error;

  // Payments the coach still has to act on come first; the rest stay newest first.
  const rows = [...payments].sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending"));

  return (
    <>
      <PageHeader title={t("nav.payments")} subtitle={t("manage.paymentsHint")} />
      <nav className="mb-4 flex flex-wrap gap-2" aria-label={t("players.colStatus")}>
        {[null, ...FILTERS].map((f) => (
          <Link
            key={f ?? "all"}
            href={f ? `/coach/payments?status=${f}` : "/coach/payments"}
            aria-current={status === f ? "true" : undefined}
            className={cn("rounded-lg border px-3 py-2 font-semibold", status === f ? "border-primary bg-primary text-white" : "border-border-strong hover:bg-primary-soft")}
          >
            {f ? dict.paymentStatus[f] : t("common.all")}
          </Link>
        ))}
      </nav>
      {payments.length === 0 && <p className="mt-6 text-muted">{t("manage.noPayments")}</p>}
      <ul data-testid="payments">
        {rows.map((pay) => (
          <li key={pay.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-border py-4">
            <span className="w-28 text-2xl font-bold tabular">{formatCurrency(Number(pay.amount), locale)}</span>
            <div className="min-w-40 flex-1">
              <Link href={`/coach/players/${pay.player_id}?tab=payments`} className="text-lg font-bold hover:underline">
                {pay.players?.first_name} {pay.players?.last_name}
              </Link>
              <p className="text-muted">
                {[(dict.paymentMethod as Record<string, string>)[pay.method], formatDate(pay.paid_at ?? pay.created_at, locale), pay.notes].filter(Boolean).join(" · ")}
              </p>
            </div>
            <PaymentStatusBadge status={pay.status} dict={dict} />
            {pay.status === "pending" && <ConfirmPayment paymentId={pay.id} method={pay.method} />}
          </li>
        ))}
      </ul>
      {payments.length === LIMIT && <p className="mt-4 text-muted">{t("manage.limited", { count: LIMIT })}</p>}
    </>
  );
}
