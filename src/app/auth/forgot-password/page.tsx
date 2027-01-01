import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { AuthCard } from "@/components/auth/auth-card";
import { ForgotPasswordForm } from "@/components/auth/auth-forms";

export default async function ForgotPasswordPage() {
  const { t } = await getI18n();
  return (
    <AuthCard
      title={t("auth.forgotTitle")}
      subtitle={t("auth.forgotSubtitle")}
      footer={<Link href="/auth/login" className="text-primary hover:underline">{t("auth.backToLogin")}</Link>}
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
