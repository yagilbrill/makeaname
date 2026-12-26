import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, CalendarClock, Clock, ExternalLink, MapPin, MessageSquareQuote, Target } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { requirePlayer } from "@/lib/auth/session";
import { getPlayerHome } from "@/lib/data/player-home";
import { formatDayLabel, formatTime } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressBar } from "@/components/ui/progress";
import { NotificationList } from "@/components/notifications/notification-list";
import { PackageCard } from "@/components/player/package-card";
import { CancelSession } from "@/components/player/cancel-session";
import { SessionStatusBadge } from "@/components/coach/status-badges";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.home") };
}

function greetingKey(now: Date) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", hourCycle: "h23" }).format(now));
  if (hour >= 5 && hour < 12) return "greeting.morning" as const;
  if (hour >= 12 && hour < 17) return "greeting.afternoon" as const;
  if (hour >= 17 && hour < 22) return "greeting.evening" as const;
  return "greeting.night" as const;
}

function timeUntil(target: Date, now: Date, t: (k: "time.days" | "time.hours" | "time.minutesShort", p: { count: number }) => string) {
  const minutes = Math.max(0, Math.round((target.getTime() - now.getTime()) / 60_000));
  if (minutes >= 48 * 60) return t("time.days", { count: Math.round(minutes / 1440) });
  if (minutes >= 60) return t("time.hours", { count: Math.round(minutes / 60) });
  return t("time.minutesShort", { count: minutes });
}

const topicTone: Record<string, BadgeTone> = {
  not_started: "neutral",
  in_progress: "info",
  needs_reinforcement: "warning",
  completed: "success",
};

/** Only http(s) links are rendered for external content. */
function safeExternal(url: string | null) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export default async function PlayerDashboardPage() {
  const ctx = await requirePlayer();
  const { t, dict, locale } = await getI18n();
  const data = await getPlayerHome(ctx.player.id);
  const now = new Date();
  const next = data.nextSession;
  const activeTopics = data.topics.filter((tp) => tp.status !== "completed");

  return (
    <div className="space-y-5">
      {/* Greeting */}
      <section className="flex items-center gap-4">
        <Avatar firstName={ctx.player.first_name} lastName={ctx.player.last_name} size="lg" />
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t(greetingKey(now), { name: ctx.player.first_name })}</h1>
          <p className="text-sm text-muted">{ctx.branding.tagline ?? t("meta.tagline")}</p>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <PackageCard packages={data.packages} playerStatus={ctx.player.status} dict={dict} locale={locale} settings={ctx.settings} />

        {/* Next session */}
        <Card data-testid="next-session">
          <CardHeader title={t("playerHome.nextSession")} icon={<CalendarClock className="size-5" />} />
          <CardBody>
            {next ? (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xl font-bold">{formatDayLabel(next.start_time, locale)}</p>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-muted tabular" dir="ltr">
                      <Clock className="size-4" aria-hidden />
                      {formatTime(next.start_time, locale)}–{formatTime(next.end_time, locale)}
                    </p>
                  </div>
                  <SessionStatusBadge status={next.status} dict={dict} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge tone="success">{t("playerHome.startsIn", { time: timeUntil(new Date(next.start_time), now, t) })}</Badge>
                  {next.training_locations && (
                    <Badge>
                      <MapPin className="size-3" aria-hidden />
                      {next.training_locations.name}
                    </Badge>
                  )}
                </div>
                {next.plan && (
                  <div className="rounded-xl bg-surface/60 p-3">
                    <p className="text-xs font-semibold text-muted">{t("playerHome.prepTitle")}</p>
                    <p className="mt-1 text-sm">{next.plan}</p>
                  </div>
                )}
                {next.status === "scheduled" && (
                  <CancelSession
                    sessionId={next.id}
                    startTime={next.start_time}
                    windowHours={ctx.settings.cancellation_window_hours}
                    policy={ctx.settings.late_cancellation_policy}
                  />
                )}
              </div>
            ) : (
              <EmptyState icon={<CalendarClock className="size-5" />} title={t("playerHome.noUpcoming")} />
            )}
          </CardBody>
        </Card>
      </div>

      {/* My program */}
      <Card>
        <CardHeader title={t("playerHome.myProgram")} subtitle={data.program?.title} icon={<Target className="size-5" />} />
        <CardBody>
          {data.program ? (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="text-muted">{t("playerHome.progress")}</span>
                    <span className="font-semibold tabular">{data.program.progress}%</span>
                  </div>
                  <ProgressBar value={data.program.progress} label={t("playerHome.progress")} />
                </div>
                <ul className="space-y-2">
                  {data.program.goals.map((goal) => (
                    <li key={goal} className="flex gap-2 text-sm">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
                      {goal}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="space-y-4">
                <div>
                  <p className="mb-2 text-sm font-semibold">{t("playerHome.activeTopics")}</p>
                  <div className="flex flex-wrap gap-2">
                    {activeTopics.map((tp) => (
                      <Badge key={tp.id} tone={topicTone[tp.status]}>
                        {tp.learning_topics?.title} · {(dict.topicStatus as Record<string, string>)[tp.status]}
                      </Badge>
                    ))}
                  </div>
                </div>
                {data.feedback?.player_feedback && (
                  <figure className="rounded-xl border border-primary/20 bg-primary-soft/40 p-4">
                    <figcaption className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-primary">
                      <MessageSquareQuote className="size-4" aria-hidden />
                      {t("playerHome.recentFeedback")}
                    </figcaption>
                    <blockquote className="text-sm">{data.feedback.player_feedback}</blockquote>
                  </figure>
                )}
              </div>
            </div>
          ) : (
            <EmptyState title={t("playerHome.noProgram")} />
          )}
        </CardBody>
      </Card>

      {/* Recommended content */}
      <Card>
        <CardHeader title={t("playerHome.recommended")} icon={<BookOpen className="size-5" />} />
        <CardBody>
          {data.content.length === 0 ? (
            <EmptyState title={t("playerHome.noContent")} />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.content.map((c) => {
                const href = safeExternal(c.external_url);
                const body = (
                  <>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <Badge tone="info">{(dict.contentType as Record<string, string>)[c.type] ?? c.type}</Badge>
                      {c.duration_minutes && <span className="text-xs text-muted">{t("common.minutes", { count: c.duration_minutes })}</span>}
                    </div>
                    <p className="font-semibold">{c.title}</p>
                    {c.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{c.description}</p>}
                    <div className="mt-3 flex items-center justify-between text-xs text-muted">
                      <span>{c.category}</span>
                      {href && <ExternalLink className="size-3.5 flip-rtl" aria-hidden />}
                    </div>
                  </>
                );
                const cls = "block h-full rounded-2xl border border-border bg-surface/40 p-4 transition-colors hover:border-border-strong";
                return (
                  <li key={c.id}>
                    {href ? (
                      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>{body}</a>
                    ) : (
                      <div className={cls}>{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader
          title={t("playerHome.notifications")}
          action={<Link href="/player/notifications" className="text-sm font-medium text-primary hover:underline">{t("common.viewAll")}</Link>}
        />
        <CardBody>
          <NotificationList rows={data.notifications} dict={dict} locale={locale} compact showMarkAll={false} />
        </CardBody>
      </Card>
    </div>
  );
}
