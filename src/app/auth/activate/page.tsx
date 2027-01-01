import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashInvitationToken, invitationState } from "@/lib/auth/invitations";
import { AuthCard } from "@/components/auth/auth-card";
import { ActivateForm } from "@/components/auth/auth-forms";
import { FormMessage } from "@/components/ui/form";

export default async function ActivatePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { t } = await getI18n();
  const { token } = await searchParams;

  let invitation: { email: string; first_name: string } | null = null;
  if (token && token.length <= 200) {
    const admin = createAdminClient();
    const { data } = await admin
      .from("player_invitations")
      .select("email, expires_at, accepted_at, revoked_at, players(first_name)")
      .eq("token_hash", hashInvitationToken(token))
      .maybeSingle();
    if (data && invitationState(data) === "valid") {
      invitation = { email: data.email, first_name: data.players?.first_name ?? "" };
    }
  }

  return (
    <AuthCard
      title={t("auth.activateTitle")}
      subtitle={invitation ? t("auth.activateSubtitle", { name: invitation.first_name }) : undefined}
      footer={<Link href="/auth/login" className="text-primary hover:underline">{t("auth.backToLogin")}</Link>}
    >
      {invitation && token ? (
        <ActivateForm token={token} email={invitation.email} />
      ) : (
        <FormMessage tone="error">{t("auth.activateInvalid")}</FormMessage>
      )}
    </AuthCard>
  );
}
