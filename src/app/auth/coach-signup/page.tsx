import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { AuthCard } from "@/components/auth/auth-card";
import { CoachSignupForm } from "@/components/auth/auth-forms";

export default async function CoachSignupPage() {
  const { t } = await getI18n();
  return (
    <AuthCard
      title={t("auth.coachSignupTitle")}
      subtitle={t("auth.coachSignupSubtitle")}
      footer={
        <>
          {t("auth.haveAccount")}{" "}
          <Link href="/auth/login" className="text-primary hover:underline">{t("auth.loginButton")}</Link>
        </>
      }
    >
      <CoachSignupForm />
    </AuthCard>
  );
}
