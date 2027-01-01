import { randomUUID } from "node:crypto";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { getBookingOptions, type WeekSession } from "@/lib/data/calendar";
import { formatDayLabel, formatTime, localDateKey } from "@/lib/format";
import { ActionForm } from "@/components/ui/action-form";
import { ButtonLink } from "@/components/ui/button";
import { Field, Input, Select, Textarea, Toggle } from "@/components/ui/form";
import { SessionQuickActions } from "@/components/coach/session-quick-actions";
import { SessionStatusBadge } from "@/components/coach/status-badges";
import { bookForPlayer, markNoShow, moveSession, resolveCancellation, savePlan } from "./actions";

const summary = "w-fit py-2 font-semibold text-primary underline underline-offset-4";

export async function BookPanel({ coachId, day, time, playerId }: { coachId: string; day: string; time?: string; playerId?: string }) {
  const { t } = await getI18n();
  const { players, locations } = await getBookingOptions(coachId);
  const chosen = players.find((p) => p.id === playerId && p.left > 0)?.id ?? "";
  return (
    <>
      <h2 className="font-display text-4xl font-bold leading-none">{t("calendar.book")}</h2>
      <p className="my-3 text-muted">{t("calendar.bookHint")}</p>
      <ActionForm key={`${day}-${time}-${chosen}`} action={bookForPlayer} submitLabel={t("calendar.book")} size="lg">
        <input type="hidden" name="idempotency_key" value={randomUUID()} />
        <Field label={t("calendar.player")} htmlFor="player_id">
          <Select id="player_id" name="player_id" required defaultValue={chosen}>
            <option value="" disabled>{t("calendar.choosePlayer")}</option>
            {players.map((p) => <option key={p.id} value={p.id} disabled={p.left === 0}>{t("calendar.playerLeft", { name: p.name, count: p.left })}</option>)}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("calendar.date")} htmlFor="date"><Input id="date" name="date" type="date" defaultValue={day} min={localDateKey(new Date())} required /></Field>
          <Field label={t("calendar.time")} htmlFor="time"><Input id="time" name="time" type="time" defaultValue={time} required /></Field>
        </div>
        <Field label={t("calendar.location")} htmlFor="location_id">
          <Select id="location_id" name="location_id">
            {locations.length === 0 && <option value="">{t("calendar.defaultLocation")}</option>}
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </Select>
        </Field>
        <Field label={t("calendar.plan")} htmlFor="plan" hint={t("calendar.planHint")}><Textarea id="plan" name="plan" maxLength={1000} /></Field>
      </ActionForm>
    </>
  );
}

export async function SessionPanel({ session: s }: { session: WeekSession }) {
  const { t, dict, locale } = await getI18n();
  const started = new Date(s.start_time) <= new Date();
  const open = s.status === "scheduled" || s.status === "pending_approval";
  return (
    <div key={s.id}>
      <h2 className="font-display text-4xl font-bold leading-none" dir="auto">{s.players?.first_name} {s.players?.last_name}</h2>
      <p className="mt-2 text-lg font-semibold">
        {formatDayLabel(s.start_time, locale)} · <bdi className="tabular">{formatTime(s.start_time, locale)}–{formatTime(s.end_time, locale)}</bdi>
      </p>
      {s.training_locations && <p className="mt-1 flex items-center gap-1.5"><MapPin className="size-4 shrink-0" aria-hidden />{s.training_locations.name}</p>}
      <div className="my-3 flex flex-wrap items-center gap-3">
        <SessionStatusBadge status={s.status} dict={dict} />
        <Link href={`/coach/players/${s.player_id}`} className="font-semibold text-primary underline underline-offset-4">{t("calendar.openPlayer")}</Link>
      </div>

      {s.status === "completed" && (
        <ButtonLink href={`/coach/sessions/${s.id}`} className="mb-4 w-full">{t("training.writeSummary")}</ButtonLink>
      )}
      {s.status === "pending_approval" && (
        <div className="space-y-3 border-t border-border py-4">
          <p className="font-semibold">{t("calendar.cancelRequest")}</p>
          <ActionForm action={resolveCancellation.bind(null, s.id, false)} submitLabel={t("calendar.approveFree")} className="space-y-2" />
          <ActionForm action={resolveCancellation.bind(null, s.id, true)} submitLabel={t("calendar.approveCharge")} variant="secondary" className="space-y-2" />
        </div>
      )}
      {s.status === "scheduled" && <div className="border-t border-border py-4"><SessionQuickActions sessionId={s.id} canComplete={started} /></div>}
      {open && started && (
        <details className="border-t border-border py-2">
          <summary className={summary}>{t("calendar.noShow")}</summary>
          <ActionForm action={markNoShow.bind(null, s.id)} submitLabel={t("calendar.noShow")} variant="secondary" className="space-y-3 py-2">
            <Toggle name="charge" defaultChecked label={t("calendar.deduct")} />
          </ActionForm>
        </details>
      )}
      {s.status === "scheduled" && (
        <details className="border-t border-border py-2">
          <summary className={summary}>{t("calendar.move")}</summary>
          <ActionForm action={moveSession.bind(null, s.id)} submitLabel={t("calendar.moveConfirm")} className="space-y-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("calendar.date")} htmlFor="move-date"><Input id="move-date" name="date" type="date" defaultValue={localDateKey(s.start_time)} min={localDateKey(new Date())} required /></Field>
              <Field label={t("calendar.time")} htmlFor="move-time"><Input id="move-time" name="time" type="time" defaultValue={formatTime(s.start_time, "en")} required /></Field>
            </div>
          </ActionForm>
        </details>
      )}
      <div className="border-t border-border pt-4">
        <ActionForm action={savePlan.bind(null, s.id)} submitLabel={t("calendar.savePlan")} variant="secondary" className="space-y-3">
          <Field label={t("calendar.plan")} htmlFor="session-plan" hint={t("calendar.planHint")}>
            <Textarea id="session-plan" name="plan" defaultValue={s.plan ?? ""} maxLength={1000} />
          </Field>
        </ActionForm>
      </div>
    </div>
  );
}
