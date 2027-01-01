"use client";

import { useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import type { TranslationKey } from "@/i18n/translate";
import { evaluateCancellation } from "@/lib/bookings/cancellation";
import { Button } from "@/components/ui/button";
import { cancelSessionAction } from "@/app/actions/sessions";

/** Shows the cancellation policy that will apply BEFORE the player confirms. */
export function CancelSession({
  sessionId,
  startTime,
  windowHours,
  policy,
}: {
  sessionId: string;
  startTime: string;
  windowHours: number;
  policy: "deduct" | "approval";
}) {
  const { t } = useI18n();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const outcome = evaluateCancellation(new Date(startTime), { cancellation_window_hours: windowHours, late_cancellation_policy: policy });
  if (outcome === "not_allowed") return null;

  const policyText =
    outcome === "free"
      ? t("sessionActions.cancelPolicyFree", { hours: windowHours })
      : outcome === "late_approval"
        ? t("sessionActions.cancelPolicyApproval")
        : t("sessionActions.cancelPolicyLate");

  return (
    <div className="space-y-2">
      {confirming ? (
        <div className="space-y-3 rounded-xl border border-warning/30 bg-warning-soft/40 p-3">
          <p className="text-sm text-warning">{policyText}</p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="danger"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const result = await cancelSessionAction(sessionId);
                  if (!result.ok) setError(result.error);
                  setConfirming(false);
                })
              }
            >
              {t("sessionActions.confirmCancel")}
            </Button>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>
              {t("common.back")}
            </Button>
          </div>
        </div>
      ) : (
        <Button size="sm" variant="outline" onClick={() => setConfirming(true)}>
          {t("sessionActions.cancelSession")}
        </Button>
      )}
      {error && <p role="alert" className="text-xs text-danger">{t(`errors.${error}` as TranslationKey)}</p>}
    </div>
  );
}
