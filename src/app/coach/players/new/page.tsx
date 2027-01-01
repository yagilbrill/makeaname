import type { Metadata } from "next";
import { getI18n } from "@/i18n/server";
import { requireCoach } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/page-header";
import { createPlayer } from "../actions";
import { PlayerForm } from "../player-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("manage.addPlayer") };
}

export default async function NewPlayerPage() {
  await requireCoach();
  const { t } = await getI18n();
  return (
    <>
      <PageHeader title={t("manage.addPlayer")} subtitle={t("manage.addPlayerHint")} />
      <PlayerForm action={createPlayer} />
    </>
  );
}
