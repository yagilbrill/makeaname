import type { Metadata } from "next";
import { getI18n } from "@/i18n/server";
import type { TranslationKey } from "@/i18n/translate";
import { requirePlayer } from "@/lib/auth/session";
import { getPlayerTraining } from "@/lib/data/training";
import { formatDate, formatDayLabel } from "@/lib/format";
import { SUMMARY_FIELDS } from "@/lib/validation/training";
import { ProgressBar } from "@/components/ui/progress";
import { TopicStatusBadge } from "@/components/coach/status-badges";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.myProgram") };
}

const heading = "font-display text-4xl font-bold leading-none";

export default async function PlayerProgramPage() {
  const ctx = await requirePlayer();
  const { t, dict, locale } = await getI18n();
  const { program: p, topics, summaries } = await getPlayerTraining(ctx.player.id);
  return (
    <div className="space-y-12">
      <section className="band -mt-6 bg-sky py-7 md:-mt-8 md:py-10">
        <h1 className="font-display text-5xl font-bold leading-none sm:text-6xl">{t("nav.myProgram")}</h1>
        {p ? (
          <div className="mt-5 grid gap-x-12 gap-y-7 md:grid-cols-[1.25fr_1fr]">
            <div>
              <h2 className="text-2xl font-bold"><bdi>{p.title}</bdi></h2>
              <p className="mt-4 text-4xl font-bold text-primary tabular">{p.progress}%</p>
              <ProgressBar value={p.progress} label={t("playerHome.progress")} className="mt-1 h-3 bg-bg" />
              {p.target_date && <p className="mt-2 font-semibold">{t("training.until", { date: formatDate(p.target_date, locale) })}</p>}
              {p.description && <p className="mt-4 max-w-prose whitespace-pre-line" dir="auto">{p.description}</p>}
            </div>
            {p.goals.length > 0 && (
              <div>
                <h3 className="text-xl font-bold">{t("training.myGoals")}</h3>
                <ul className="mt-2 list-disc space-y-1.5 ps-5 text-lg marker:text-primary">{p.goals.map((g) => <li key={g}><bdi>{g}</bdi></li>)}</ul>
              </div>
            )}
          </div>
        ) : <p className="mt-4 text-lg">{t("playerHome.noProgram")}</p>}
      </section>

      {p?.recommendations && (
        <section>
          <h2 className={heading}>{t("training.recommendations")}</h2>
          <p className="mt-3 max-w-prose whitespace-pre-line text-lg" dir="auto">{p.recommendations}</p>
        </section>
      )}

      {topics.length > 0 && (
        <section>
          <h2 className={heading}>{t("training.topics")}</h2>
          <ul className="mt-2">
            {topics.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-border py-4">
                <div>
                  <p className="text-lg font-bold"><bdi>{x.learning_topics?.title}</bdi></p>
                  {x.coach_feedback && <p><bdi>{x.coach_feedback}</bdi></p>}
                </div>
                <TopicStatusBadge status={x.status} dict={dict} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className={heading}>{t("training.summaries")}</h2>
        {summaries.length === 0 && <p className="mt-3">{t("training.noSummaries")}</p>}
        <ul className="mt-2" data-testid="summaries">
          {summaries.map((s, i) => (
            <li key={s.id} className="border-b border-border">
              <details open={i === 0}>
                <summary className="py-4 text-xl font-bold">{formatDayLabel(s.training_sessions.start_time, locale)}</summary>
                <dl className="grid gap-x-10 gap-y-4 pb-6 sm:grid-cols-2">
                  {[...SUMMARY_FIELDS].reverse().filter((f) => s[f]).map((f) => (
                    <div key={f} className={f === "player_feedback" ? "rounded-xl bg-surface-2 p-4 sm:col-span-2" : undefined}>
                      <dt className="font-bold">{t(`training.${f}` as TranslationKey)}</dt>
                      <dd className="whitespace-pre-line" dir="auto">{s[f]}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
