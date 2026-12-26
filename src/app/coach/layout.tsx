import type { ReactNode } from "react";
import { getI18n } from "@/i18n/server";
import { requireCoach } from "@/lib/auth/session";
import { getUnreadCount } from "@/lib/data/notifications";
import { CoachShell } from "@/components/layout/coach-shell";
import { SignOutButton } from "@/components/layout/sign-out-button";

export default async function CoachLayout({ children }: { children: ReactNode }) {
  const ctx = await requireCoach();
  const { t } = await getI18n();
  const unread = await getUnreadCount(ctx.userId);
  return (
    <CoachShell
      businessName={ctx.branding.businessName}
      tagline={ctx.branding.tagline}
      coachName={ctx.coach.coach_name}
      unread={unread}
      signOut={<SignOutButton label={t("auth.logout")} iconOnly />}
    >
      {children}
    </CoachShell>
  );
}
