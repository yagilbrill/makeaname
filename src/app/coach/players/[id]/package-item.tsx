import { getI18n } from "@/i18n/server";
import { formatDate, formatDateTime, formatCurrency, localDateKey } from "@/lib/format";
import { availableCredits, packageDisplayStatus, type PackageStatus } from "@/lib/packages/credits";
import type { PlayerPackage } from "@/lib/data/player-profile";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input } from "@/components/ui/form";
import { Shirt } from "@/components/ui/shirt";
import { PackageStatusBadge } from "@/components/coach/status-badges";
import { changePackage } from "../actions";

const summary = "w-fit py-2 font-semibold text-primary underline underline-offset-4";

export async function PackageItem({ pkg, lowBalance }: { pkg: PlayerPackage; lowBalance: number }) {
  const { t, dict, locale } = await getI18n();
  const display = packageDisplayStatus({ ...pkg, status: pkg.status as PackageStatus }, lowBalance);
  const usable = display === "active" || display === "low_balance";
  const left = availableCredits(pkg);
  const action = changePackage.bind(null, pkg.id);
  const canExtend = ["active", "expired", "frozen"].includes(pkg.status);
  const canCancel = !["canceled", "completed"].includes(pkg.status);
  const reason = (id: string) => (
    <Field label={t("manage.reason")} htmlFor={`${id}-${pkg.id}`}>
      <Input id={`${id}-${pkg.id}`} name="reason" required maxLength={300} />
    </Field>
  );

  return (
    <li className="grid grid-cols-[5.5rem_1fr] gap-x-5 border-b border-border py-6 sm:grid-cols-[7rem_1fr]">
      <Shirt value={usable ? left : 0} label={t("coachDashboard.shirtLabel", { count: usable ? left : 0 })} className="w-full" />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-xl font-bold">{pkg.name}</h3>
          <PackageStatusBadge status={display} dict={dict} />
        </div>
        <p>{t("manage.packageUse", { used: pkg.used_credits, booked: pkg.reserved_credits, total: pkg.total_credits })}</p>
        <p className="text-muted">
          {formatCurrency(Number(pkg.price), locale)}
          {" · "}
          {pkg.expires_at ? t("package.validUntil", { date: formatDate(pkg.expires_at, locale) }) : t("manage.validAfterPayment", { days: pkg.validity_days })}
        </p>

        {canCancel && (
          <details className="mt-2">
            <summary className={summary}>{t("manage.changePackage")}</summary>
            <div className="mt-3 space-y-8 rounded-xl bg-surface p-4">
              <ActionForm action={action} submitLabel={t("manage.adjust")} variant="secondary" resetOnSuccess className="space-y-3">
                <input type="hidden" name="change" value="adjust" />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={t("manage.delta")} htmlFor={`delta-${pkg.id}`} hint={t("manage.deltaHint")}>
                    <Input id={`delta-${pkg.id}`} name="delta" type="number" step={1} dir="ltr" required />
                  </Field>
                  {reason("adjust")}
                </div>
              </ActionForm>
              {canExtend && (
                <ActionForm action={action} submitLabel={t("manage.extend")} variant="secondary" resetOnSuccess className="space-y-3">
                  <input type="hidden" name="change" value="extend" />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label={t("manage.newExpiry")} htmlFor={`expiry-${pkg.id}`}>
                      <Input id={`expiry-${pkg.id}`} name="expiry" type="date" min={localDateKey(new Date())} required />
                    </Field>
                    {reason("extend")}
                  </div>
                </ActionForm>
              )}
              {(pkg.status === "active" || pkg.status === "frozen") && (
                <ActionForm action={action} submitLabel={pkg.status === "frozen" ? t("manage.unfreeze") : t("manage.freeze")} variant="secondary" resetOnSuccess className="space-y-3">
                  <input type="hidden" name="change" value={pkg.status === "frozen" ? "unfreeze" : "freeze"} />
                  {reason("freeze")}
                </ActionForm>
              )}
              <ActionForm action={action} submitLabel={t("manage.cancelPackage")} variant="danger" className="space-y-3 border-t border-border-strong pt-6">
                <input type="hidden" name="change" value="cancel" />
                {reason("cancel")}
              </ActionForm>
            </div>
          </details>
        )}

        {pkg.package_transactions.length > 0 && (
          <details>
            <summary className={summary}>{t("manage.history")}</summary>
            <ul className="divide-y divide-border">
              {pkg.package_transactions.map((tx) => (
                <li key={tx.id} className="flex justify-between gap-4 py-2 text-sm">
                  <span>
                    <span className="font-semibold">{(dict.transactionType as Record<string, string>)[tx.transaction_type] ?? tx.transaction_type}</span>
                    {tx.reason && !/^[a-z_]+$/.test(tx.reason) && <span className="block text-muted">{tx.reason}</span>}
                    <span className="block text-muted">{formatDateTime(tx.created_at, locale)}</span>
                  </span>
                  {tx.credit_amount !== 0 && <span className="font-bold tabular" dir="ltr">{tx.credit_amount > 0 ? "+" : ""}{tx.credit_amount}</span>}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </li>
  );
}
