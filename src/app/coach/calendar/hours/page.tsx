import type { Metadata } from "next";
import { getI18n } from "@/i18n/server";
import { requireCoach } from "@/lib/auth/session";
import { getCoachHours } from "@/lib/data/calendar";
import { formatDateTime, localDateKey } from "@/lib/format";
import { EXCEPTION_TYPES } from "@/lib/validation/calendar";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/page-header";
import { SubmitButton } from "@/components/ui/submit-button";
import { addException, addHours, addLocation, makeUsualLocation, removeException, removeHours, removeLocation } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("calendar.hours") };
}

const heading = "font-display text-4xl font-bold leading-none";
const columns = "grid gap-x-12 gap-y-6 lg:grid-cols-[1.25fr_1fr]";

export default async function HoursPage() {
  const ctx = await requireCoach();
  const { t, dict, locale } = await getI18n();
  const { rules, exceptions, locations } = await getCoachHours(ctx.coach.id);
  const today = localDateKey(new Date());
  // 2027-01-03 is a Sunday; only the weekday name is used.
  const dayNames = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale === "he" ? "he-IL" : "en-GB", { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2027, 0, 3 + i))),
  );
  const locationSelect = (id: string) => (
    <Field label={t("calendar.location")} htmlFor={id}>
      <Select id={id} name="location_id">{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select>
    </Field>
  );

  return (
    <>
      <PageHeader
        title={t("calendar.hours")}
        subtitle={t("calendar.hoursHint")}
        actions={<ButtonLink href="/coach/calendar" variant="secondary">{t("calendar.backToCalendar")}</ButtonLink>}
      />
      <div className="space-y-14">
        <section className={columns}>
          <div>
            <h2 className={heading}>{t("calendar.weekly")}</h2>
            <ul className="mt-3" data-testid="weekly-hours">
              {dayNames.map((name, i) => {
                const windows = rules.filter((r) => r.day_of_week === i);
                return (
                  <li key={name} className="grid grid-cols-[6.5rem_1fr] items-start gap-4 border-b border-border py-3">
                    <span className="py-1.5 text-lg font-bold">{name}</span>
                    {windows.length === 0 ? <span className="py-2 text-muted">{t("calendar.dayOff")}</span> : (
                      <ul className="space-y-2">
                        {windows.map((w) => (
                          <li key={w.id} className="flex items-center justify-between gap-3">
                            <span>
                              <bdi className="text-lg font-semibold tabular">{w.start_time.slice(0, 5)}–{w.end_time.slice(0, 5)}</bdi>
                              {w.training_locations && <span className="block text-sm text-muted">{w.training_locations.name}</span>}
                            </span>
                            <form action={removeHours.bind(null, w.id)}><SubmitButton size="sm" variant="ghost">{t("calendar.remove")}</SubmitButton></form>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
          <div>
            <h3 className="mb-3 text-xl font-bold">{t("calendar.addHours")}</h3>
            <ActionForm action={addHours} submitLabel={t("calendar.addHours")}>
              <Field label={t("calendar.day")} htmlFor="day_of_week">
                <Select id="day_of_week" name="day_of_week">{dayNames.map((n, i) => <option key={n} value={i}>{n}</option>)}</Select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("calendar.from")} htmlFor="start_time"><Input id="start_time" name="start_time" type="time" required /></Field>
                <Field label={t("calendar.to")} htmlFor="end_time"><Input id="end_time" name="end_time" type="time" required /></Field>
              </div>
              {locations.length > 0 && locationSelect("hours-location")}
            </ActionForm>
          </div>
        </section>

        <section className={columns}>
          <div>
            <h2 className={heading}>{t("calendar.timeOff")}</h2>
            <p className="mt-2 max-w-prose text-muted">{t("calendar.timeOffHint")}</p>
            {exceptions.length === 0 && <p className="mt-4">{t("calendar.noTimeOff")}</p>}
            <ul className="mt-3" data-testid="time-off">
              {exceptions.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-4 border-b border-border py-3">
                  <div>
                    <p className="text-lg font-bold"><bdi>{e.title || (dict.exceptionType as Record<string, string>)[e.type]}</bdi></p>
                    <p>{formatDateTime(e.start_time, locale)} – {formatDateTime(e.end_time, locale)}</p>
                    {e.conflicts > 0 && <p className="font-semibold text-warning">{t("calendar.conflicts", { count: e.conflicts })}</p>}
                  </div>
                  <form action={removeException.bind(null, e.id)}><SubmitButton size="sm" variant="ghost">{t("calendar.remove")}</SubmitButton></form>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="mb-3 text-xl font-bold">{t("calendar.addTimeOff")}</h3>
            <ActionForm action={addException} submitLabel={t("calendar.addTimeOff")} resetOnSuccess>
              <Field label={t("calendar.type")} htmlFor="type">
                <Select id="type" name="type">{EXCEPTION_TYPES.map((x) => <option key={x} value={x}>{dict.exceptionType[x]}</option>)}</Select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("calendar.fromDate")} htmlFor="from_date"><Input id="from_date" name="from_date" type="date" min={today} required /></Field>
                <Field label={t("calendar.toDate")} htmlFor="to_date"><Input id="to_date" name="to_date" type="date" min={today} /></Field>
                <Field label={t("calendar.from")} htmlFor="from_time" hint={t("calendar.wholeDay")}><Input id="from_time" name="from_time" type="time" /></Field>
                <Field label={t("calendar.to")} htmlFor="to_time"><Input id="to_time" name="to_time" type="time" /></Field>
              </div>
              <Field label={t("calendar.title")} htmlFor="title"><Input id="title" name="title" maxLength={80} /></Field>
            </ActionForm>
          </div>
        </section>

        <section className={columns}>
          <div>
            <h2 className={heading}>{t("calendar.locations")}</h2>
            <ul className="mt-3">
              {locations.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3">
                  <div>
                    <p className="text-lg font-bold">{l.name}</p>
                    {l.address && <p className="text-muted">{l.address}</p>}
                  </div>
                  {l.is_default ? <Badge tone="info">{t("calendar.usual")}</Badge> : (
                    <div className="flex flex-wrap items-center gap-2">
                      <form action={makeUsualLocation.bind(null, l.id)}><SubmitButton size="sm" variant="secondary">{t("calendar.makeUsual")}</SubmitButton></form>
                      <ActionForm action={removeLocation.bind(null, l.id)} submitLabel={t("calendar.remove")} size="sm" variant="ghost" className="flex flex-wrap items-center gap-2" />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="mb-3 text-xl font-bold">{t("calendar.addLocation")}</h3>
            <ActionForm action={addLocation} submitLabel={t("calendar.addLocation")} resetOnSuccess>
              <Field label={t("players.colName")} htmlFor="name"><Input id="name" name="name" required minLength={2} maxLength={80} /></Field>
              <Field label={t("calendar.address")} htmlFor="address"><Input id="address" name="address" maxLength={160} /></Field>
            </ActionForm>
          </div>
        </section>
      </div>
    </>
  );
}
