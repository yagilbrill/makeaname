import type { Metadata } from "next";
import { getI18n } from "@/i18n/server";
import { requirePlayer } from "@/lib/auth/session";
import { NotificationsPage } from "@/components/notifications/notifications-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("notifications.title") };
}

export default async function PlayerNotificationsPage() {
  const ctx = await requirePlayer();
  return <NotificationsPage userId={ctx.userId} />;
}
