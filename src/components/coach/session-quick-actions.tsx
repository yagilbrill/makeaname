"use client";

import { useState, useTransition } from "react";
import { Check, X } from "lucide-react";
import { useI18n } from "@/i18n/client";
import type { TranslationKey } from "@/i18n/translate";
import { Button } from "@/components/ui/button";
import { cancelSessionAction, completeSessionAction } from "@/app/actions/sessions";

export function SessionQuickActions({ sessionId, canComplete }: { sessionId: string; canComplete: boolean }) {
  const { t } = useI18n();
  const [pending, startTransition] = useTransition();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      setError(null);
      const result = await fn();
      if (!result.ok) setError(result.error ?? "unknown");
      setConfirmCancel(false);
    });

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canComplete && (
        <Button
          size="sm"
          variant="secondary"
          disabled={pending}
          onClick={() => run(() => completeSessionAction(sessionId))}
          icon={<Check className="size-4 text-primary" aria-hidden />}
        >
          {t("sessionActions.markCompleted")}
        </Button>
      )}
      {confirmCancel ? (
        <>
          <Button size="sm" variant="danger" disabled={pending} onClick={() => run(() => cancelSessionAction(sessionId))}>
            {t("sessionActions.confirmCancel")}
          </Button>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirmCancel(false)}>
            {t("common.back")}
          </Button>
        </>
      ) : (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirmCancel(true)} icon={<X className="size-4" aria-hidden />}>
          {t("sessionActions.cancelSession")}
        </Button>
      )}
      {error && (
        <span role="alert" className="text-xs text-danger">
          {t(`errors.${error}` as TranslationKey)}
        </span>
      )}
    </div>
  );
}
