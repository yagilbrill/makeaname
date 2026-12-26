import type { Metadata } from "next";
import { Languages, Palette, Timer } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { requireCoach } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { BrandingForm, TrainingSettingsForm } from "./settings-forms";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("settings.title") };
}

export default async function SettingsPage() {
  const ctx = await requireCoach();
  const { t } = await getI18n();
  const c = ctx.coach;
  return (
    <>
      <PageHeader title={t("settings.title")} subtitle={t("settings.subtitle")} />
      <div className="space-y-6">
        <Card>
          <CardHeader title={t("settings.branding")} subtitle={t("settings.brandingHint")} icon={<Palette className="size-5" />} />
          <CardBody>
            <BrandingForm
              values={{
                business_name: c.business_name,
                coach_name: c.coach_name,
                tagline: c.tagline,
                phone: c.phone,
                email: c.email,
                default_locale: c.default_locale,
              }}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title={t("settings.myLanguage")} icon={<Languages className="size-5" />} action={<LanguageSwitcher />} />
        </Card>
        <Card>
          <CardHeader title={t("settings.training")} subtitle={t("settings.trainingHint")} icon={<Timer className="size-5" />} />
          <CardBody>
            <TrainingSettingsForm settings={ctx.settings} />
          </CardBody>
        </Card>
      </div>
    </>
  );
}
