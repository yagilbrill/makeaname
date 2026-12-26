import { redirect } from "next/navigation";
import { getI18n } from "@/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { AuthCard } from "@/components/auth/auth-card";
import { ResetPasswordForm } from "@/components/auth/auth-forms";

/** Reached from the recovery email via /auth/callback, which establishes a session. */
export default async function ResetPasswordPage() {
  const { t } = await getI18n();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/forgot-password");
  return (
    <AuthCard title={t("auth.resetTitle")} subtitle={t("auth.resetSubtitle")}>
      <ResetPasswordForm />
    </AuthCard>
  );
}
