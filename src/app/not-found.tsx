import { getI18n } from "@/i18n/server";
import { ButtonLink } from "@/components/ui/button";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="space-y-4">
        <p className="text-6xl font-extrabold text-primary">404</p>
        <p className="text-muted">{t("common.notFound")}</p>
        <ButtonLink href="/">{t("common.back")}</ButtonLink>
      </div>
    </main>
  );
}
