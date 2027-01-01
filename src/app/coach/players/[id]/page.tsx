import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getI18n } from "@/i18n/server";
import type { TranslationKey } from "@/i18n/translate";
import { requireCoach } from "@/lib/auth/session";
import { getPlayerProfile } from "@/lib/data/player-profile";
import { formatCurrency, formatDate, formatDayLabel, formatTime } from "@/lib/format";
import { availableCredits, isExpired, type PackageStatus } from "@/lib/packages/credits";
import { PAYMENT_METHODS } from "@/lib/validation/management";
import { cn } from "@/lib/cn";
import { ActionForm } from "@/components/ui/action-form";
import { ButtonLink } from "@/components/ui/button";
import { Field, Input, Select, Textarea, Toggle } from "@/components/ui/form";
import { Shirt } from "@/components/ui/shirt";
import { ConfirmPayment } from "@/components/coach/confirm-payment";
import { PaymentStatusBadge, PlayerStatusBadge, SessionStatusBadge } from "@/components/coach/status-badges";
import { SessionQuickActions } from "@/components/coach/session-quick-actions";
import { assignPackage, savePlayerNotes } from "../actions";
import { InviteLink } from "./invite-link";
import { ProgramTab } from "./program-tab";
import { PackageItem } from "./package-item";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("manage.playerPage") };
}

const TABS = ["details", "program", "packages", "sessions", "payments"] as const;
type Tab = (typeof TABS)[number];
const tabLabels: Record<Tab, TranslationKey> = {
  details: "manage.details",
  program: "training.program",
  packages: "nav.packages",
  sessions: "manage.sessions",
  payments: "nav.payments",
};
const heading = "font-display text-4xl font-bold leading-none";

export default async function PlayerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const ctx = await requireCoach();
  const { t, dict, locale } = await getI18n();
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const data = await getPlayerProfile(ctx.coach.id, id);
  if (!data) notFound();
  const requested = (await searchParams).tab;
  const tab: Tab = TABS.find((x) => x === requested) ?? "details";
  const { player: p } = data;
  const now = new Date();
  const left = data.packages
    .filter((pkg) => pkg.status === "active" && !isExpired({ ...pkg, status: pkg.status as PackageStatus }, now))
    .reduce((n, pkg) => n + availableCredits(pkg), 0);

  const details: [string, string | null, boolean?][] = [
    [t("profile.email"), p.email, true],
    [t("settings.phone"), p.phone, true],
    [t("manage.birthDate"), p.date_of_birth ? formatDate(p.date_of_birth, locale) : null],
    [t("profile.position"), p.position],
    [t("players.level"), p.level ? (dict.levels as Record<string, string>)[p.level] : null],
    [t("profile.club"), p.club],
    [t("profile.goals"), p.goals],
    [t("manage.guardian"), [p.guardian_name, p.guardian_relation].filter(Boolean).join(" · ") || null],
    [t("manage.guardianPhone"), p.guardian_phone, true],
    [t("manage.guardianEmail"), p.guardian_email, true],
  ];

  return (
    <>
      <section className="band -mt-6 bg-sky pt-8 lg:-mt-8">
        <div className="flex items-center gap-5 sm:gap-8">
          <Shirt value={left} label={t("coachDashboard.shirtLabel", { count: left })} className="w-24 shrink-0 sm:w-36" />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-5xl font-bold leading-none sm:text-6xl">{p.first_name} {p.last_name}</h1>
            <p className="mt-2 text-lg font-semibold">{t("coachDashboard.shirtLabel", { count: left })}</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <PlayerStatusBadge status={p.status} dict={dict} />
              <ButtonLink href={`/coach/players/${p.id}/edit`} variant="secondary" size="sm">{t("manage.editPlayer")}</ButtonLink>
            </div>
          </div>
        </div>
        <nav className="mt-7 flex gap-6 overflow-x-auto" aria-label={t("manage.playerPage")}>
          {TABS.map((x) => (
            <Link
              key={x}
              href={`/coach/players/${p.id}${x === "details" ? "" : `?tab=${x}`}`}
              aria-current={tab === x ? "page" : undefined}
              className={cn("whitespace-nowrap border-b-4 pb-3 pt-1 text-lg font-bold", tab === x ? "border-primary text-primary" : "border-transparent hover:border-primary/40")}
            >
              {t(tabLabels[x])}
            </Link>
          ))}
        </nav>
      </section>

      <div className="mt-9">
        {tab === "details" && (
          <div className="grid gap-12 lg:grid-cols-[1.25fr_1fr]">
            <section>
              <h2 className={heading}>{t("manage.details")}</h2>
              <dl className="mt-3 divide-y divide-border">
                {details.map(([label, value, ltr]) => (
                  <div key={label} className="grid grid-cols-[9rem_1fr] gap-4 py-3">
                    <dt className="text-muted">{label}</dt>
                    <dd className="min-w-0 break-words font-semibold"><span dir={ltr ? "ltr" : "auto"}>{value || t("common.emptyValue")}</span></dd>
                  </div>
                ))}
              </dl>
            </section>
            <div className="space-y-12">
              {!p.user_id && (
                <section>
                  <h2 className={heading}>{t("manage.invite")}</h2>
                  <p className="my-3">
                    {data.invitationExpiresAt ? t("manage.inviteOpen", { date: formatDate(data.invitationExpiresAt, locale) }) : t("manage.inviteHint")}
                  </p>
                  <InviteLink playerId={p.id} hasOpenInvitation={Boolean(data.invitationExpiresAt)} />
                </section>
              )}
              <section>
                <h2 className={heading}>{t("manage.notes")}</h2>
                <p className="my-3 text-muted">{t("manage.notesHint")}</p>
                <ActionForm action={savePlayerNotes.bind(null, p.id)} submitLabel={t("common.save")}>
                  <Textarea name="notes" defaultValue={data.notes} aria-label={t("manage.notes")} maxLength={5000} className="min-h-36" />
                </ActionForm>
              </section>
            </div>
          </div>
        )}

        {tab === "program" && <ProgramTab coachId={ctx.coach.id} playerId={p.id} />}

        {tab === "packages" && (
          <div className="grid gap-12 lg:grid-cols-[1.25fr_1fr]">
            <section>
              <h2 className={heading}>{t("nav.packages")}</h2>
              {data.packages.length === 0 ? (
                <p className="mt-4 text-muted">{t("players.noPackage")}</p>
              ) : (
                <ul>{data.packages.map((pkg) => <PackageItem key={pkg.id} pkg={pkg} lowBalance={ctx.settings.low_balance_threshold} />)}</ul>
              )}
            </section>
            <section>
              <h2 className={heading}>{t("coachDashboard.doAddPackage")}</h2>
              {data.templates.length === 0 ? (
                <div className="mt-4 space-y-4">
                  <p>{t("manage.noTemplates")}</p>
                  <ButtonLink href="/coach/packages">{t("manage.goToPackages")}</ButtonLink>
                </div>
              ) : (
                <div className="mt-5">
                  <ActionForm action={assignPackage.bind(null, p.id)} submitLabel={t("coachDashboard.doAddPackage")} size="lg" resetOnSuccess>
                    <input type="hidden" name="idempotency_key" value={randomUUID()} />
                    <Field label={t("manage.package")} htmlFor="template_id">
                      <Select id="template_id" name="template_id" required>
                        {data.templates.map((tpl) => (
                          <option key={tpl.id} value={tpl.id}>
                            {t("manage.templateOption", { name: tpl.name, count: tpl.session_count, price: formatCurrency(Number(tpl.price), locale) })}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Toggle name="paid" label={t("manage.alreadyPaid")} description={t("manage.alreadyPaidHint")} />
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label={t("manage.method")} htmlFor="method">
                        <Select id="method" name="method">
                          {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{dict.paymentMethod[m]}</option>)}
                        </Select>
                      </Field>
                      <Field label={t("manage.amount")} htmlFor="amount" hint={t("manage.amountHint")}>
                        <Input id="amount" name="amount" type="number" min={0} step="0.01" inputMode="decimal" dir="ltr" />
                      </Field>
                    </div>
                    <Field label={t("manage.paymentNotes")} htmlFor="notes"><Input id="notes" name="notes" maxLength={300} /></Field>
                  </ActionForm>
                </div>
              )}
            </section>
          </div>
        )}

        {tab === "sessions" && (
          <section className="max-w-4xl">
            <h2 className={heading}>{t("manage.sessions")}</h2>
            {data.sessions.length === 0 && <p className="mt-4 text-muted">{t("manage.noSessions")}</p>}
            <ul className="mt-2">
              {data.sessions.map((s) => {
                const live = s.status === "scheduled" || s.status === "pending_approval";
                return (
                  <li key={s.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-border py-4">
                    <time dateTime={s.start_time} className="text-3xl font-bold leading-none text-primary tabular">{formatTime(s.start_time, locale)}</time>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold">{formatDayLabel(s.start_time, locale)}.{formatDate(s.start_time, locale).slice(-4)}</p>
                      {s.training_locations && <p className="text-muted">{s.training_locations.name}</p>}
                    </div>
                    <SessionStatusBadge status={s.status} dict={dict} />
                    {s.status === "completed" && <ButtonLink href={`/coach/sessions/${s.id}`} size="sm" variant="secondary">{t("training.writeSummary")}</ButtonLink>}
                    {live && <SessionQuickActions sessionId={s.id} canComplete={new Date(s.start_time) <= now} />}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {tab === "payments" && (
          <section className="max-w-4xl">
            <h2 className={heading}>{t("nav.payments")}</h2>
            {data.payments.length === 0 && <p className="mt-4 text-muted">{t("manage.noPayments")}</p>}
            <ul className="mt-2">
              {data.payments.map((pay) => (
                <li key={pay.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-border py-4">
                  <span className="text-2xl font-bold tabular">{formatCurrency(Number(pay.amount), locale)}</span>
                  <div className="min-w-0 flex-1">
                    <p>{(dict.paymentMethod as Record<string, string>)[pay.method]} · {formatDate(pay.paid_at ?? pay.created_at, locale)}</p>
                    {pay.notes && <p className="text-muted">{pay.notes}</p>}
                  </div>
                  <PaymentStatusBadge status={pay.status} dict={dict} />
                  {pay.status === "pending" && <ConfirmPayment paymentId={pay.id} method={pay.method} />}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
