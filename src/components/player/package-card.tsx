import { AlertTriangle, CalendarPlus } from "lucide-react";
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
  type PackageCredits,
  type PackageStatus,
} from "@/lib/packages/credits";
import type { CoachSettings } from "@/lib/settings/defaults";
import { Shirt } from "@/components/ui/shirt";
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
  const expired = warnings.includes("expired");
  const remainingText =
    remaining === 0 ? dict.package.remainingNone : remaining === 1 ? dict.package.remainingOne : t(dict.package.remaining, { count: remaining });

  return (
    <section data-testid="package-card" className="grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-x-5 gap-y-5 sm:grid-cols-[minmax(0,13rem)_1fr] sm:gap-x-8">
      <Shirt value={expired ? 0 : remaining} label={expired ? dict.package.warningExpired : remainingText} className="w-full" />
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-4xl font-bold leading-none">{dict.package.myPackage}</h2>
          {pkg && <PackageStatusBadge status={packageDisplayStatus(pkg, settings.low_balance_threshold, now)} dict={dict} />}
        </div>
        {pkg ? (
          <>
            {!expired && pkg.status === "active" && <p className="text-xl font-bold text-primary">{remainingText}</p>}
            <p>
              <span className="font-semibold">{pkg.name}</span>
              <span className="block text-sm">{t(dict.package.completedOf, { used: pkg.used_credits, total: pkg.total_credits })}</span>
            </p>
            {pkg.reserved_credits > 0 && <p className="text-sm">{t(dict.package.reserved, { count: pkg.reserved_credits })}</p>}
            {pkg.expires_at && (
              <p className="text-sm">
                {t(expired ? dict.package.expiredOn : dict.package.validUntil, { date: formatDate(pkg.expires_at, locale) })}
              </p>
            )}
            {pkg.status === "pending_payment" && <p className="font-semibold text-warning">{dict.package.pendingPaymentBody}</p>}
          </>
        ) : (
          <p>
            <span className="font-semibold">{dict.package.noPackageTitle}</span>
            <span className="block text-sm">{dict.package.noPackageBody}</span>
          </p>
        )}
      </div>

      <div className="col-span-full space-y-3">
        {warnings.length > 0 && (
          <ul className="space-y-1">
            {warnings.map((w) => (
              <li key={w} className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="size-4 shrink-0" aria-hidden />
                {w === "two_left" && dict.package.warningTwoLeft}
                {w === "one_left" && dict.package.warningOneLeft}
                {w === "expiring_soon" && t(dict.package.warningExpiringSoon, { days: Math.max(0, daysUntilExpiry(pkg!.expires_at, now) ?? 0) })}
                {w === "expired" && dict.package.warningExpired}
              </li>
            ))}
          </ul>
        )}
        {/* Self-booking ships with the calendar; the button is disabled and explained, never a dead link. */}
        <Button size="lg" className="w-full" disabled icon={<CalendarPlus className="size-5" aria-hidden />} data-testid="book-session">
          {dict.playerHome.bookSession}
        </Button>
        <p className="text-center text-sm">
          {eligibility.eligible ? dict.playerHome.bookingSoon : dict.eligibility[eligibility.reason]}
        </p>
      </div>
    </section>
  );
}
