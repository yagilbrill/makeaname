"use client";

import { useActionState } from "react";
import { useI18n } from "@/i18n/client";
import type { TranslationKey } from "@/i18n/translate";
import type { CoachSettings } from "@/lib/settings/defaults";
import { Field, FormMessage, Input, Select } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { saveBranding, saveTrainingSettings, type SettingsState } from "./actions";

function Status({ state }: { state: SettingsState }) {
  const { t } = useI18n();
  if (state?.ok) return <FormMessage tone="success">{t("common.saved")}</FormMessage>;
  if (state?.error) return <FormMessage tone="error">{t(`errors.${state.error}` as TranslationKey)}</FormMessage>;
  return null;
}

export function BrandingForm({
  values,
}: {
  values: { business_name: string; coach_name: string; tagline: string | null; phone: string | null; email: string | null; default_locale: string };
}) {
  const { t } = useI18n();
  const [state, action] = useActionState(saveBranding, undefined);
  return (
    <form action={action} className="space-y-4">
      <Status state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("settings.businessName")} htmlFor="business_name">
          <Input id="business_name" name="business_name" defaultValue={values.business_name} required maxLength={60} dir="auto" />
        </Field>
        <Field label={t("settings.coachName")} htmlFor="coach_name">
          <Input id="coach_name" name="coach_name" defaultValue={values.coach_name} required maxLength={80} />
        </Field>
        <Field label={t("settings.tagline")} htmlFor="tagline">
          <Input id="tagline" name="tagline" defaultValue={values.tagline ?? ""} maxLength={80} dir="auto" />
        </Field>
        <Field label={t("settings.defaultLanguage")} htmlFor="default_locale">
          <Select id="default_locale" name="default_locale" defaultValue={values.default_locale}>
            <option value="he">{t("common.hebrew")}</option>
            <option value="en">{t("common.english")}</option>
          </Select>
        </Field>
        <Field label={t("settings.phone")} htmlFor="phone">
          <Input id="phone" name="phone" type="tel" defaultValue={values.phone ?? ""} dir="ltr" />
        </Field>
        <Field label={t("settings.email")} htmlFor="email">
          <Input id="email" name="email" type="email" defaultValue={values.email ?? ""} dir="ltr" />
        </Field>
      </div>
      <SubmitButton pendingLabel={t("common.saving")}>{t("common.save")}</SubmitButton>
    </form>
  );
}

const numericFields: { name: keyof CoachSettings; label: TranslationKey; min: number; max: number }[] = [
  { name: "session_duration_minutes", label: "settings.sessionDuration", min: 15, max: 240 },
  { name: "break_minutes", label: "settings.breakMinutes", min: 0, max: 120 },
  { name: "cancellation_window_hours", label: "settings.cancellationWindow", min: 0, max: 168 },
  { name: "min_booking_notice_hours", label: "settings.minNotice", min: 0, max: 168 },
  { name: "max_advance_booking_days", label: "settings.maxAdvance", min: 1, max: 365 },
  { name: "max_sessions_per_day", label: "settings.maxPerDay", min: 1, max: 30 },
  { name: "session_reminder_hours", label: "settings.sessionReminder", min: 0, max: 168 },
  { name: "low_balance_threshold", label: "settings.lowBalance", min: 0, max: 10 },
  { name: "expiry_reminder_days", label: "settings.expiryReminder", min: 0, max: 60 },
];

export function TrainingSettingsForm({ settings }: { settings: CoachSettings }) {
  const { t } = useI18n();
  const [state, action] = useActionState(saveTrainingSettings, undefined);
  return (
    <form action={action} className="space-y-4">
      <Status state={state} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {numericFields.map((f) => (
          <Field key={f.name} label={t(f.label)} htmlFor={f.name}>
            <Input id={f.name} name={f.name} type="number" inputMode="numeric" min={f.min} max={f.max} defaultValue={String(settings[f.name])} required />
          </Field>
        ))}
        <Field label={t("settings.latePolicy")} htmlFor="late_cancellation_policy">
          <Select id="late_cancellation_policy" name="late_cancellation_policy" defaultValue={settings.late_cancellation_policy}>
            <option value="deduct">{t("settings.latePolicyDeduct")}</option>
            <option value="approval">{t("settings.latePolicyApproval")}</option>
          </Select>
        </Field>
      </div>
      <SubmitButton pendingLabel={t("common.saving")}>{t("common.save")}</SubmitButton>
    </form>
  );
}
