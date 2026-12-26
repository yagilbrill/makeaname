"use client";

import { useEffect } from "react";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";

export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="grid min-h-[50dvh] place-items-center p-6 text-center">
      <div className="space-y-4">
        <p className="text-lg font-semibold">{t("common.error")}</p>
        {error.digest && <p className="text-xs text-subtle" dir="ltr">ref: {error.digest}</p>}
        <Button onClick={reset}>{t("common.back")}</Button>
      </div>
    </div>
  );
}
