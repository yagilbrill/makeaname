"use client";

import { useActionState } from "react";
import { useI18n } from "@/i18n/client";
import type { TranslationKey } from "@/i18n/translate";
import { Field, FormMessage, Input, Toggle } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { updateMyProfile } from "@/app/actions/player";

export function ProfileForm({ phone, reminders, promo, lastMinute }: { phone: string | null; reminders: boolean; promo: boolean; lastMinute: boolean }) {
  const { t } = useI18n();
  const [state, action] = useActionState(updateMyProfile, undefined);
  return (
    <form action={action} className="space-y-4">
      {state?.ok && <FormMessage tone="success">{t("common.saved")}</FormMessage>}
      {state?.error && <FormMessage tone="error">{t(`errors.${state.error}` as TranslationKey)}</FormMessage>}
      <Field label={t("profile.phone")} htmlFor="phone">
        <Input id="phone" name="phone" type="tel" defaultValue={phone ?? ""} dir="ltr" maxLength={20} />
      </Field>
      <Toggle name="reminders" defaultChecked={reminders} label={t("profile.remindersOptIn")} />
      <Toggle name="promo_opt_in" defaultChecked={promo} label={t("profile.promoOptIn")} />
      <Toggle name="last_minute_opt_in" defaultChecked={lastMinute} label={t("profile.lastMinuteOptIn")} />
      <SubmitButton pendingLabel={t("common.saving")}>{t("common.save")}</SubmitButton>
    </form>
  );
}
