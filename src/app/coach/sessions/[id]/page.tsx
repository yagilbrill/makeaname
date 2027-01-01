import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getI18n } from "@/i18n/server";
import type { TranslationKey } from "@/i18n/translate";
import { requireCoach } from "@/lib/auth/session";
import { getLearningTopics, getSessionForSummary } from "@/lib/data/training";
import { formatDateTime, localDateKey } from "@/lib/format";
import { SUMMARY_FIELDS } from "@/lib/validation/training";
import { ActionForm } from "@/components/ui/action-form";
import { ButtonLink } from "@/components/ui/button";
import { CheckList } from "@/components/ui/check-list";
import { Field, Textarea, Toggle } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/page-header";
import { SessionQuickActions } from "@/components/coach/session-quick-actions";
import { saveSummary } from "../../programs/actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("training.summary") };
}

export default async function SessionSummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireCoach();
  const { t, locale } = await getI18n();
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const [data, topics] = await Promise.all([getSessionForSummary(ctx.coach.id, id), getLearningTopics(ctx.coach.id)]);
  if (!data) notFound();
  const { session, summary } = data;
  const name = `${session.players?.first_name ?? ""} ${session.players?.last_name ?? ""}`.trim();
  return (
    <>
      <PageHeader
        title={t("training.summary")}
        subtitle={<><bdi className="font-semibold text-fg">{name}</bdi> · {formatDateTime(session.start_time, locale)}</>}
        actions={<ButtonLink variant="secondary" href={`/coach/calendar?day=${localDateKey(session.start_time)}&session=${session.id}`}>{t("calendar.backToCalendar")}</ButtonLink>}
      />
      {session.status !== "completed" ? (
        <div className="space-y-4">
          <p className="text-lg">{t("errors.summary_needs_completed")}</p>
          {session.status === "scheduled" && <SessionQuickActions sessionId={session.id} canComplete={new Date(session.start_time) <= new Date()} />}
        </div>
      ) : (
        <ActionForm action={saveSummary.bind(null, session.id)} submitLabel={t("training.saveSummary")} size="lg" className="max-w-4xl space-y-7">
          {topics.length > 0 && <CheckList name="topics" label={t("training.workedOn")} items={topics.map((x) => ({ id: x.id, label: x.title }))} checked={data.topicIds} />}
          <div className="grid gap-5 sm:grid-cols-2">
            {SUMMARY_FIELDS.map((f) => (
              <Field key={f} label={t(`training.${f}` as TranslationKey)} htmlFor={f} className={f === "player_feedback" ? "sm:col-span-2" : undefined}>
                <Textarea id={f} name={f} defaultValue={summary?.[f] ?? ""} maxLength={2000} />
              </Field>
            ))}
          </div>
          <Toggle name="publish" defaultChecked={summary?.publication_status === "published"} label={t("training.publish")} description={t("training.publishHint")} />
          <Field label={t("manage.notes")} htmlFor="private_notes" hint={t("manage.notesHint")} className="border-t border-border pt-6">
            <Textarea id="private_notes" name="private_notes" defaultValue={data.notes} maxLength={5000} />
          </Field>
        </ActionForm>
      )}
    </>
  );
}
