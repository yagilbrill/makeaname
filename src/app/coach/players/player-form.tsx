import { getI18n } from "@/i18n/server";
import type { Player } from "@/lib/auth/session";
import { PLAYER_LEVELS } from "@/lib/validation/management";
import { ActionForm, type FormAction } from "@/components/ui/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/form";

export async function PlayerForm({ action, player }: { action: FormAction; player?: Player }) {
  const { t, dict } = await getI18n();
  const group = "grid gap-4 sm:grid-cols-2";
  const legend = "mb-4 font-display text-3xl font-bold leading-none";
  return (
    <ActionForm action={action} submitLabel={player ? t("common.save") : t("manage.addPlayer")} size="lg" className="max-w-3xl space-y-10">
      <fieldset>
        <legend className={legend}>{t("manage.details")}</legend>
        <div className={group}>
          <Field label={t("manage.firstName")} htmlFor="first_name"><Input id="first_name" name="first_name" defaultValue={player?.first_name} required maxLength={60} /></Field>
          <Field label={t("manage.lastName")} htmlFor="last_name"><Input id="last_name" name="last_name" defaultValue={player?.last_name} required maxLength={60} /></Field>
          <Field label={t("profile.email")} htmlFor="email" hint={t("manage.emailHint")}><Input id="email" name="email" type="email" dir="ltr" defaultValue={player?.email ?? ""} /></Field>
          <Field label={t("settings.phone")} htmlFor="phone"><Input id="phone" name="phone" type="tel" dir="ltr" defaultValue={player?.phone ?? ""} /></Field>
          <Field label={t("manage.birthDate")} htmlFor="date_of_birth"><Input id="date_of_birth" name="date_of_birth" type="date" defaultValue={player?.date_of_birth ?? ""} /></Field>
          {player && player.status !== "invited" && (
            <Field label={t("players.colStatus")} htmlFor="status" hint={t("manage.archiveHint")}>
              <Select id="status" name="status" defaultValue={player.status}>
                {(["active", "inactive", "archived"] as const).map((s) => <option key={s} value={s}>{dict.playerStatus[s]}</option>)}
              </Select>
            </Field>
          )}
        </div>
      </fieldset>
      <fieldset>
        <legend className={legend}>{t("manage.football")}</legend>
        <div className={group}>
          <Field label={t("profile.position")} htmlFor="position"><Input id="position" name="position" defaultValue={player?.position ?? ""} /></Field>
          <Field label={t("players.level")} htmlFor="level">
            <Select id="level" name="level" defaultValue={player?.level ?? ""}>
              <option value="">{t("common.none")}</option>
              {PLAYER_LEVELS.map((l) => <option key={l} value={l}>{dict.levels[l]}</option>)}
            </Select>
          </Field>
          <Field label={t("profile.club")} htmlFor="club"><Input id="club" name="club" defaultValue={player?.club ?? ""} /></Field>
          <Field label={t("profile.goals")} htmlFor="goals" className="sm:col-span-2"><Textarea id="goals" name="goals" defaultValue={player?.goals ?? ""} /></Field>
        </div>
      </fieldset>
      <fieldset>
        <legend className={legend}>{t("manage.guardian")}</legend>
        <div className={group}>
          <Field label={t("players.colName")} htmlFor="guardian_name"><Input id="guardian_name" name="guardian_name" defaultValue={player?.guardian_name ?? ""} /></Field>
          <Field label={t("manage.relation")} htmlFor="guardian_relation"><Input id="guardian_relation" name="guardian_relation" defaultValue={player?.guardian_relation ?? ""} /></Field>
          <Field label={t("settings.phone")} htmlFor="guardian_phone"><Input id="guardian_phone" name="guardian_phone" type="tel" dir="ltr" defaultValue={player?.guardian_phone ?? ""} /></Field>
          <Field label={t("profile.email")} htmlFor="guardian_email"><Input id="guardian_email" name="guardian_email" type="email" dir="ltr" defaultValue={player?.guardian_email ?? ""} /></Field>
        </div>
      </fieldset>
    </ActionForm>
  );
}
