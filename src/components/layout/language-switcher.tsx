"use client";

import { useTransition } from "react";
import { Languages } from "lucide-react";
import { setLocale } from "@/app/actions/locale";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/cn";

export function LanguageSwitcher({ compact = false, className }: { compact?: boolean; className?: string }) {
  const { locale, t } = useI18n();
  const [pending, startTransition] = useTransition();
  const next = locale === "he" ? "en" : "he";

  return (
    <button
      type="button"
      onClick={() => startTransition(() => setLocale(next))}
      disabled={pending}
      aria-label={`${t("common.language")}: ${next === "he" ? t("common.hebrew") : t("common.english")}`}
      data-testid="language-switcher"
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-surface/60 px-3 text-sm font-medium text-muted transition-colors hover:text-fg disabled:opacity-60",
        className,
      )}
    >
      <Languages className="size-4" aria-hidden />
      {!compact && <span lang={next}>{next === "he" ? t("common.hebrew") : t("common.english")}</span>}
    </button>
  );
}
