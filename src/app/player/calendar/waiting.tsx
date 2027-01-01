import { getI18n } from "@/i18n/server";
import { weekdayNames } from "@/lib/calendar/waiting";
import type { getMyWaiting } from "@/lib/data/waiting";
import { ActionForm } from "@/components/ui/action-form";
import { CheckList } from "@/components/ui/check-list";
import { Field, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { leaveWaiting, saveWaiting } from "./actions";

export async function Waiting({ entry }: { entry: Awaited<ReturnType<typeof getMyWaiting>> }) {
  const { t, locale } = await getI18n();
  const names = weekdayNames(locale);
  return (
    <section data-testid="waiting">
      <h2 className="font-display text-4xl font-bold leading-none">{t("waiting.title")}</h2>
      <p className="mt-2 max-w-prose">{t(entry ? "waiting.onList" : "waiting.playerHint")}</p>
      <details className="mt-3" open={Boolean(entry)}>
        <summary className="w-fit py-2 font-semibold text-primary underline underline-offset-4">{t(entry ? "waiting.change" : "waiting.join")}</summary>
        <ActionForm key={entry?.id ?? "new"} action={saveWaiting} submitLabel={t(entry ? "common.save" : "waiting.join")} className="max-w-2xl space-y-5 py-3">
          <CheckList name="days" label={t("waiting.days")} items={names.map((label, i) => ({ id: String(i), label }))} checked={(entry?.preferred_days ?? []).map(String)} />
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("calendar.from")} htmlFor="wait-from"><Input id="wait-from" name="from" type="time" defaultValue={entry?.preferred_time_start?.slice(0, 5) ?? ""} /></Field>
            <Field label={t("calendar.to")} htmlFor="wait-to"><Input id="wait-to" name="to" type="time" defaultValue={entry?.preferred_time_end?.slice(0, 5) ?? ""} /></Field>
          </div>
          <Field label={t("waiting.note")} htmlFor="wait-notes"><Input id="wait-notes" name="notes" maxLength={200} defaultValue={entry?.notes ?? ""} /></Field>
        </ActionForm>
      </details>
      {entry && <form action={leaveWaiting}><SubmitButton size="sm" variant="ghost">{t("waiting.leave")}</SubmitButton></form>}
    </section>
  );
}
