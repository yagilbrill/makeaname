import Link from "next/link";
import type { Metadata } from "next";
import { getI18n } from "@/i18n/server";
import { isDemoLoginEnabled } from "@/lib/env";
import { safeNextPath } from "@/lib/validation/auth";
import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "@/components/auth/auth-forms";
import { demoSignIn } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("auth.loginTitle") };
}

// Development-only quick sign-in accounts (see supabase/seed.sql).
const DEMO_ACCOUNTS = [
  { email: "coach@makeaname.dev", role: "coach" as const },
  { email: "player01@makeaname.dev", role: "player" as const, name: "עידו לוי" },
  { email: "player04@makeaname.dev", role: "player" as const, name: "יונתן פרץ" },
  { email: "player06@makeaname.dev", role: "player" as const, name: "דניאל אברהם" },
];

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { t } = await getI18n();
  const params = await searchParams;
  const initialError = params.error === "no_access" ? "noAccess" : params.error === "demo" ? "invalidCredentials" : undefined;
  return (
    <AuthCard
      title={t("auth.loginTitle")}
      subtitle={t("auth.loginSubtitle")}
      footer={
        isDemoLoginEnabled() ? (
          <div className="rounded-2xl border border-dashed border-warning/40 bg-warning-soft/40 p-4 text-start">
            <p className="mb-3 text-xs font-semibold text-warning">{t("auth.demoTitle")}</p>
            <div className="flex flex-wrap gap-2">
              {DEMO_ACCOUNTS.map((account) => (
                <form key={account.email} action={demoSignIn}>
                  <input type="hidden" name="email" value={account.email} />
                  <button
                    type="submit"
                    data-testid={`demo-${account.role}-${account.email.split("@")[0]}`}
                    className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-fg hover:border-primary/50"
                  >
                    {account.role === "coach" ? t("auth.demoCoach") : t("auth.demoPlayer", { name: account.name ?? "" })}
                  </button>
                </form>
              ))}
            </div>
          </div>
        ) : undefined
      }
    >
      <LoginForm next={safeNextPath(params.next) ?? undefined} initialError={initialError} />
      <p className="mt-6 text-center text-sm text-muted">
        <Link href="/auth/coach-signup" className="hover:text-fg">
          {t("auth.coachSignupTitle")}
        </Link>
      </p>
    </AuthCard>
  );
}
