import Link from "next/link";
import { getI18n } from "@/i18n/server";
import type { TranslationKey } from "@/i18n/translate";
import { getLearningTopics, getPlayerTraining } from "@/lib/data/training";
import { formatDate } from "@/lib/format";
import { PRIORITIES, PROGRAM_STATUSES, TOPIC_STATUSES } from "@/lib/validation/training";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { TopicStatusBadge } from "@/components/coach/status-badges";
import { addPlayerTopic, removePlayerTopic, savePlayerTopic, saveProgram } from "../../programs/actions";

const heading = "font-display text-4xl font-bold leading-none";

export async function ProgramTab({ coachId, playerId }: { coachId: string; playerId: string }) {
  const { t, dict, locale } = await getI18n();
  const [{ program: p, finished, topics, summaries }, all] = await Promise.all([getPlayerTraining(playerId), getLearningTopics(coachId)]);
  const unused = all.filter((x) => !topics.some((y) => y.topic_id === x.id));
  const prioritySelect = (id: string, value = "medium") => (
    <Field label={t("training.priority")} htmlFor={id}>
      <Select id={id} name="priority" defaultValue={value}>{PRIORITIES.map((x) => <option key={x} value={x}>{t(`training.priority_${x}` as TranslationKey)}</option>)}</Select>
    </Field>
  );

  return (
    <div className="grid gap-12 lg:grid-cols-2">
      <section>
        <h2 className={heading}>{t(p ? "training.program" : "training.createProgram")}</h2>
        <div className="mt-5">
          <ActionForm key={p?.id ?? "new"} action={saveProgram.bind(null, playerId, p?.id ?? null)} submitLabel={t("training.saveProgram")} size="lg">
            <Field label={t("training.programTitle")} htmlFor="program-title"><Input id="program-title" name="title" defaultValue={p?.title} required minLength={2} maxLength={120} /></Field>
            <Field label={t("training.goals")} htmlFor="goals" hint={t("training.goalsHint")}><Textarea id="goals" name="goals" defaultValue={p?.goals.join("\n")} /></Field>
            <Field label={t("training.about")} htmlFor="program-description"><Textarea id="program-description" name="description" defaultValue={p?.description ?? ""} maxLength={2000} /></Field>
            <Field label={t("training.recommendations")} htmlFor="recommendations"><Textarea id="recommendations" name="recommendations" defaultValue={p?.recommendations ?? ""} maxLength={2000} /></Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label={t("training.progressPercent")} htmlFor="progress"><Input id="progress" name="progress" type="number" min={0} max={100} dir="ltr" defaultValue={p?.progress ?? 0} required /></Field>
              <Field label={t("training.targetDate")} htmlFor="target_date"><Input id="target_date" name="target_date" type="date" defaultValue={p?.target_date ?? ""} /></Field>
              <Field label={t("players.colStatus")} htmlFor="program-status">
                <Select id="program-status" name="status" defaultValue={p?.status ?? "active"}>{PROGRAM_STATUSES.map((s) => <option key={s} value={s}>{t(`training.status_${s}` as TranslationKey)}</option>)}</Select>
              </Field>
            </div>
          </ActionForm>
        </div>
        {finished.length > 0 && (
          <p className="mt-6 text-muted">{t("training.finishedPrograms")} {finished.map((f) => f.title).join(", ")}</p>
        )}
      </section>

      <div className="space-y-12">
        <section>
          <h2 className={heading}>{t("training.topics")}</h2>
          <ul className="mt-2" data-testid="player-topics">
            {topics.map((x) => (
              <li key={x.id} className="border-b border-border py-3">
                <details>
                  <summary className="flex flex-wrap items-center gap-3">
                    <bdi className="flex-1 text-lg font-bold">{x.learning_topics?.title}</bdi>
                    <TopicStatusBadge status={x.status} dict={dict} />
                  </summary>
                  <div className="my-3 space-y-3 rounded-xl bg-surface p-4">
                    <ActionForm action={savePlayerTopic.bind(null, x.id)} submitLabel={t("common.save")} variant="secondary">
                      <div className="grid grid-cols-2 gap-3">
                        <Field label={t("players.colStatus")} htmlFor={`status-${x.id}`}>
                          <Select id={`status-${x.id}`} name="status" defaultValue={x.status}>{TOPIC_STATUSES.map((s) => <option key={s} value={s}>{dict.topicStatus[s]}</option>)}</Select>
                        </Field>
                        {prioritySelect(`priority-${x.id}`, x.priority)}
                      </div>
                      <Field label={t("training.topicFeedback")} htmlFor={`feedback-${x.id}`} hint={t("calendar.planHint")}><Textarea id={`feedback-${x.id}`} name="coach_feedback" defaultValue={x.coach_feedback ?? ""} maxLength={1000} /></Field>
                    </ActionForm>
                    <form action={removePlayerTopic.bind(null, x.id)}><SubmitButton size="sm" variant="ghost">{t("training.removeTopic")}</SubmitButton></form>
                  </div>
                </details>
              </li>
            ))}
          </ul>
          {unused.length > 0 && (
            <div className="mt-5">
              <ActionForm action={addPlayerTopic.bind(null, playerId)} submitLabel={t("training.addTopic")} variant="secondary">
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t("training.topic")} htmlFor="topic_id"><Select id="topic_id" name="topic_id">{unused.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</Select></Field>
                  {prioritySelect("new-priority")}
                </div>
              </ActionForm>
            </div>
          )}
        </section>

        <section>
          <h2 className={heading}>{t("training.summaries")}</h2>
          {summaries.length === 0 && <p className="mt-3 text-muted">{t("training.noSummaries")}</p>}
          <ul className="mt-2">
            {summaries.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-4 border-b border-border py-3">
                <Link href={`/coach/sessions/${s.session_id}`} className="font-semibold text-primary underline underline-offset-4">{formatDate(s.training_sessions.start_time, locale)}</Link>
                {s.publication_status === "draft" ? <Badge tone="warning">{t("training.status_draft")}</Badge> : <Badge tone="success">{t("training.published")}</Badge>}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
