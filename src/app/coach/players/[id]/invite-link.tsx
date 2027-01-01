"use client";

import { useState, useTransition } from "react";
import { Copy, Link2 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import type { TranslationKey } from "@/i18n/translate";
import { Button } from "@/components/ui/button";
import { FormMessage, Input } from "@/components/ui/form";
import { createInvitation, type InviteResult } from "../actions";

export function InviteLink({ playerId, hasOpenInvitation }: { playerId: string; hasOpenInvitation: boolean }) {
  const { t } = useI18n();
  const [result, setResult] = useState<InviteResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-3">
      <Button
        variant="secondary"
        disabled={pending}
        icon={<Link2 className="size-5" aria-hidden />}
        onClick={() => startTransition(async () => { setCopied(false); setResult(await createInvitation(playerId)); })}
      >
        {pending ? t("common.loading") : hasOpenInvitation ? t("manage.replaceInvite") : t("manage.createInvite")}
      </Button>
      {result && !result.ok && <FormMessage tone="error">{t(`errors.${result.error}` as TranslationKey)}</FormMessage>}
      {result?.ok && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <Input readOnly value={result.link} dir="ltr" aria-label={t("manage.inviteLink")} data-testid="invite-link" onFocus={(e) => e.currentTarget.select()} />
            <Button
              icon={<Copy className="size-5" aria-hidden />}
              onClick={() => navigator.clipboard.writeText(result.link).then(() => setCopied(true), () => setCopied(false))}
            >
              {copied ? t("manage.copied") : t("manage.copy")}
            </Button>
          </div>
          <p className="text-sm text-muted">{t("manage.inviteOnce")}</p>
        </div>
      )}
    </div>
  );
}
