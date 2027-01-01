import type { Metadata } from "next";
import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { requireCoach } from "@/lib/auth/session";
import { weekdayNames } from "@/lib/calendar/waiting";
import { getWaitingList } from "@/lib/data/waiting";
import { formatDate, formatDateTime, formatTime, localDateKey } from "@/lib/format";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { SubmitButton } from "@/components/ui/submit-button";
import { removeWaiting } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.waitingList") };
}

export default async function WaitingListPage() {
  const ctx = await requireCoach();
  const { t, locale } = await getI18n();
  const entries = await getWaitingList(ctx.coach.id);
  const names = weekdayNames(locale);
  return (
    <>
      <PageHeader title={t("nav.waitingList")} subtitle={t("waiting.coachHint")} />
      {entries.length === 0 && <p className="text-lg">{t("waiting.empty")}</p>}
      <ul data-testid="waiting-list">
        {entries.map((e) => (
          <li key={e.id} className="grid gap-x-10 gap-y-4 border-b border-border py-5 lg:grid-cols-[1fr_1.4fr_auto] lg:items-start">
            <div>
              <Link href={`/coach/players/${e.player_id}`} className="text-xl font-bold hover:underline"><bdi>{e.players?.first_name} {e.players?.last_name}</bdi></Link>
              <p className="text-muted">{t("waiting.since", { date: formatDate(e.created_at, locale) })}</p>
              {e.last_notified_at && <p className="text-muted">{t("waiting.lastOffer", { when: formatDateTime(e.last_notified_at, locale) })}</p>}
            </div>
            <div className="space-y-2">
              <p className="text-lg">
                <span className="font-semibold">{e.preferred_days.length ? [...e.preferred_days].sort().map((d) => names[d]).join(", ") : t("waiting.anyDay")}</span>
                {e.preferred_time_start && e.preferred_time_end && <> · <bdi className="tabular">{e.preferred_time_start.slice(0, 5)}–{e.preferred_time_end.slice(0, 5)}</bdi></>}
              </p>
              {e.notes && <p dir="auto">{e.notes}</p>}
              {e.free.length > 0 ? (
                <div>
                  <p className="mb-2 text-muted">{t("waiting.freeTimes")}</p>
                  <div className="flex flex-wrap gap-2">
                    {e.free.map((s) => (
                      <ButtonLink key={s} size="sm" variant="secondary" href={`/coach/calendar?day=${localDateKey(s)}&book=1&time=${formatTime(s, "he")}&player=${e.player_id}`}>{formatDateTime(s, locale)}</ButtonLink>
                    ))}
                  </div>
                </div>
              ) : <p className="text-muted">{t("waiting.noFree")}</p>}
            </div>
            <form action={removeWaiting.bind(null, e.id)}><SubmitButton size="sm" variant="ghost">{t("calendar.remove")}</SubmitButton></form>
          </li>
        ))}
      </ul>
    </>
  );
}
