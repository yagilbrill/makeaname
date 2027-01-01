import type { Metadata } from "next";
import { getI18n } from "@/i18n/server";
import { requirePlayer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { ProfileForm } from "./profile-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("profile.title") };
}

export default async function PlayerProfilePage() {
  const ctx = await requirePlayer();
  const { t, dict } = await getI18n();
  const supabase = await createClient();
  const prefs = await supabase.from("notification_preferences").select("reminders").maybeSingle();
  const p = ctx.player;
  const dash = t("common.emptyValue");
  const rows: [string, string | null, boolean?][] = [
    [t("profile.email"), ctx.email, true],
    [t("profile.position"), p.position],
    [t("players.level"), p.level ? (dict.levels as Record<string, string>)[p.level] : null],
    [t("profile.club"), p.club],
    [t("profile.goals"), p.goals],
    [t("profile.guardian"), [p.guardian_name, p.guardian_phone].filter(Boolean).join(" · ") || null],
  ];

  return (
    <div className="space-y-5">
      <section className="flex items-center gap-4">
        <Avatar firstName={p.first_name} lastName={p.last_name} size="xl" />
        <div>
          <h1 className="font-display text-5xl font-bold leading-none">{p.first_name} {p.last_name}</h1>
          <p className="text-sm text-muted">{t("profile.title")}</p>
        </div>
      </section>

      <Card>
        <CardHeader title={t("profile.personal")} />
        <CardBody>
          <dl className="divide-y divide-border">
            {rows.map(([label, value, ltr]) => (
              <div key={label} className="flex justify-between gap-6 py-3 text-sm">
                <dt className="text-muted">{label}</dt>
                <dd className="text-end font-medium" dir={ltr ? "ltr" : undefined}>{value || dash}</dd>
              </div>
            ))}
          </dl>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={t("profile.preferences")} />
        <CardBody>
          <ProfileForm phone={p.phone} promo={p.promo_opt_in} lastMinute={p.last_minute_opt_in} reminders={prefs.data?.reminders ?? true} />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={t("common.language")} action={<LanguageSwitcher />} />
      </Card>

      <div className="lg:hidden">
        <SignOutButton label={t("auth.logout")} className="w-full justify-center border border-border" />
      </div>
    </div>
  );
}
