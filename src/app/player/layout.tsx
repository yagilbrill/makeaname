import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getI18n } from "@/i18n/server";
import { requirePlayer } from "@/lib/auth/session";
import { publicEnv } from "@/lib/env";
import { getUnreadCount } from "@/lib/data/notifications";
import { PlayerShell } from "@/components/layout/player-shell";
import { SignOutButton } from "@/components/layout/sign-out-button";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  const portal = t("nav.playerScreen");
  return { title: { default: portal, template: `%s · ${portal} · ${publicEnv.appName}` } };
}

export default async function PlayerLayout({ children }: { children: ReactNode }) {
  const ctx = await requirePlayer();
  const { t } = await getI18n();
  const unread = await getUnreadCount(ctx.userId);
  return (
    <PlayerShell
      businessName={ctx.branding.businessName}
      unread={unread}
      signOut={<SignOutButton label={t("auth.logout")} />}
    >
      {children}
    </PlayerShell>
  );
}
