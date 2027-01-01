import type { Metadata } from "next";
import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { requireCoach } from "@/lib/auth/session";
import { getLearningTopics, getProgramsOverview } from "@/lib/data/training";
import { formatDate } from "@/lib/format";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/page-header";
import { ProgressBar } from "@/components/ui/progress";
import { SubmitButton } from "@/components/ui/submit-button";
import { addLearningTopic, hideLearningTopic } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.programs") };
}

const heading = "font-display text-4xl font-bold leading-none";

export default async function ProgramsPage() {
  const ctx = await requireCoach();
  const { t, locale } = await getI18n();
  const [players, topics] = await Promise.all([getProgramsOverview(ctx.coach.id), getLearningTopics(ctx.coach.id)]);
  // Players still without a program come first: they are the work to do.
  const rows = [...players].sort((a, b) => Number(Boolean(a.program)) - Number(Boolean(b.program)));
  return (
    <>
      <PageHeader title={t("nav.programs")} subtitle={t("training.programsHint")} />
      <div className="grid gap-12 lg:grid-cols-[1.6fr_1fr]">
        <section>
          <h2 className={heading}>{t("nav.players")}</h2>
          <ul className="mt-2" data-testid="programs">
            {rows.map((p) => (
              <li key={p.id} className="grid items-center gap-x-6 gap-y-2 border-b border-border py-4 sm:grid-cols-[1fr_11rem]">
                <div className="min-w-0">
                  <Link href={`/coach/players/${p.id}?tab=program`} className="text-lg font-bold hover:underline"><bdi>{p.name}</bdi></Link>
                  {p.program ? (
                    <p className="text-muted">
                      <bdi>{p.program.title}</bdi>
                      {p.program.target_date && ` · ${t("training.until", { date: formatDate(p.program.target_date, locale) })}`}
                    </p>
                  ) : <p className="font-semibold text-warning">{t("training.noProgram")}</p>}
                  <div className="mt-1 flex flex-wrap gap-2">
                    {p.program?.status === "draft" && <Badge tone="warning">{t("training.status_draft")}</Badge>}
                    {p.reinforce > 0 && <Badge tone="warning">{t("training.toReinforce", { count: p.reinforce })}</Badge>}
                  </div>
                </div>
                {p.program ? (
                  <div>
                    <span className="font-bold tabular">{p.program.progress}%</span>
                    <ProgressBar value={p.program.progress} label={t("playerHome.progress")} />
                  </div>
                ) : <ButtonLink href={`/coach/players/${p.id}?tab=program`} size="sm" className="justify-self-start">{t("training.createProgram")}</ButtonLink>}
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className={heading}>{t("training.topics")}</h2>
          <p className="mt-2 text-muted">{t("training.topicsHint")}</p>
          <ul className="my-4">
            {topics.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3 border-b border-border py-1.5">
                <span><bdi className="font-semibold">{x.title}</bdi>{x.category && <span className="text-muted"> · <bdi>{x.category}</bdi></span>}</span>
                <form action={hideLearningTopic.bind(null, x.id)}><SubmitButton size="sm" variant="ghost">{t("calendar.remove")}</SubmitButton></form>
              </li>
            ))}
          </ul>
          <ActionForm action={addLearningTopic} submitLabel={t("training.addTopic")} resetOnSuccess>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("training.topic")} htmlFor="topic-title"><Input id="topic-title" name="title" required minLength={2} maxLength={80} /></Field>
              <Field label={t("training.category")} htmlFor="topic-category"><Input id="topic-category" name="category" maxLength={40} /></Field>
            </div>
          </ActionForm>
        </section>
      </div>
    </>
  );
}
