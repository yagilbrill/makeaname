import { AlertTriangle, CalendarPlus, RefreshCw } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries/he";
import type { Locale } from "@/i18n/config";
import { interpolate } from "@/i18n/translate";
import { formatDate } from "@/lib/format";
import {
  availableCredits,
  bookingEligibility,
  daysUntilExpiry,
  packageDisplayStatus,
  packageWarnings,
  progressPercent,
  shouldSuggestRenewal,
  type PackageCredits,
  type PackageStatus,
} from "@/lib/packages/credits";
import type { CoachSettings } from "@/lib/settings/defaults";
import { Card } from "@/components/ui/card";
import { ProgressRing } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { PackageStatusBadge } from "@/components/coach/status-badges";

interface Pkg extends PackageCredits {
  id: string;
  name: string;
}

/** Picks the package the player cares about: the one bookings would use. */
export function currentPackage(packages: Pkg[], now = new Date()): Pkg | null {
  const { packageIndex } = bookingEligibility(packages, { now });
  if (packageIndex !== null) return packages[packageIndex];
  return (
    packages.find((p) => p.status === "pending_payment") ??
    packages.find((p) => p.status === "frozen") ??
    packages[0] ??
    null
  );
}

export function PackageCard({
  packages: raw,
  playerStatus,
  dict,
  locale,
  settings,
}: {
  packages: (Omit<Pkg, "status"> & { status: string })[];
  playerStatus: string;
  dict: Dictionary;
  locale: Locale;
  settings: CoachSettings;
}) {
  const packages = raw.map((p) => ({ ...p, status: p.status as PackageStatus }));
  const now = new Date();
  const pkg = currentPackage(packages, now);
  const eligibility = bookingEligibility(packages, { playerStatus, now });
  const t = (template: string, params?: Record<string, string | number>) => interpolate(template, params);

  const warnings = pkg ? packageWarnings(pkg, { expiryReminderDays: settings.expiry_reminder_days, now }) : [];
  const remaining = pkg ? availableCredits(pkg) : 0;
  const tone = !pkg || warnings.includes("expired") ? "danger" : warnings.length > 0 ? "warning" : "primary";
  const showRenew = shouldSuggestRenewal(pkg, {
    expiryReminderDays: settings.expiry_reminder_days,
    lowBalanceThreshold: settings.low_balance_threshold,
    now,
  });

  return (
    <Card className="relative overflow-hidden p-5 sm:p-6" data-testid="package-card">
      <div aria-hidden className="pointer-events-none absolute -end-16 -top-16 size-48 rounded-full bg-primary/10 blur-3xl" />
      <div className="relative flex items-center justify-between gap-3">
        <h2 className="text-base font-bold">{dict.package.myPackage}</h2>
        {pkg && <PackageStatusBadge status={packageDisplayStatus(pkg, settings.low_balance_threshold, now)} dict={dict} />}
      </div>

      {pkg ? (
        <div className="relative mt-4 flex items-center gap-5">
          <ProgressRing value={progressPercent(pkg.used_credits, pkg.total_credits)} tone={tone} label={pkg.name}>
            <div>
              <p className="text-3xl font-extrabold tabular">{remaining}</p>
              <p className="text-[11px] text-muted">{dict.players.colRemaining}</p>
            </div>
          </ProgressRing>
          <div className="min-w-0 space-y-1.5">
            <p className="text-lg font-bold">{pkg.name}</p>
            <p className="text-sm text-fg">{t(dict.package.completedOf, { used: pkg.used_credits, total: pkg.total_credits })}</p>
            <p className="text-sm font-semibold text-primary">
              {remaining === 0 ? dict.package.remainingNone : remaining === 1 ? dict.package.remainingOne : t(dict.package.remaining, { count: remaining })}
            </p>
            {pkg.reserved_credits > 0 && <p className="text-xs text-muted">{t(dict.package.reserved, { count: pkg.reserved_credits })}</p>}
            {pkg.expires_at && (
              <p className="text-sm text-muted">
                {warnings.includes("expired")
                  ? t(dict.package.expiredOn, { date: formatDate(pkg.expires_at, locale) })
                  : t(dict.package.validUntil, { date: formatDate(pkg.expires_at, locale) })}
              </p>
            )}
            {pkg.status === "pending_payment" && <p className="text-sm text-warning">{dict.package.pendingPaymentBody}</p>}
          </div>
        </div>
      ) : (
        <div className="relative mt-4">
          <p className="font-semibold">{dict.package.noPackageTitle}</p>
          <p className="text-sm text-muted">{dict.package.noPackageBody}</p>
        </div>
      )}

      {warnings.length > 0 && (
        <ul className="relative mt-4 space-y-1.5">
          {warnings.map((w) => (
            <li key={w} className="flex items-center gap-2 text-sm text-warning">
              <AlertTriangle className="size-4 shrink-0" aria-hidden />
              {w === "two_left" && dict.package.warningTwoLeft}
              {w === "one_left" && dict.package.warningOneLeft}
              {w === "expiring_soon" && t(dict.package.warningExpiringSoon, { days: Math.max(0, daysUntilExpiry(pkg!.expires_at, now) ?? 0) })}
              {w === "expired" && dict.package.warningExpired}
            </li>
          ))}
        </ul>
      )}

      <div className="relative mt-5 space-y-2">
        {/* Self-booking ships in Phase 3; the button is disabled and labelled, never a dead link. */}
        <Button size="lg" className="w-full" disabled icon={<CalendarPlus className="size-5" aria-hidden />} data-testid="book-session">
          {dict.playerHome.bookSession}
        </Button>
        <p className="text-center text-xs text-muted">
          {eligibility.eligible ? dict.playerHome.bookingSoon : dict.eligibility[eligibility.reason]}
        </p>
        {showRenew && (
          <Button variant="secondary" className="w-full" disabled icon={<RefreshCw className="size-4" aria-hidden />}>
            {dict.package.renew} · {dict.common.soon}
          </Button>
        )}
      </div>
    </Card>
  );
}
