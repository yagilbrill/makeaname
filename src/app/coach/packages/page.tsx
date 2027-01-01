import type { Metadata } from "next";
import { getI18n } from "@/i18n/server";
import { requireCoach } from "@/lib/auth/session";
import { formatCurrency } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { Field, Input } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/page-header";
import { Shirt } from "@/components/ui/shirt";
import { SubmitButton } from "@/components/ui/submit-button";
import { saveTemplate, setTemplateActive } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.packages") };
}

interface Template {
  id: string;
  name: string;
  description: string | null;
  session_count: number;
  price: number;
  validity_days: number;
  status: string;
}

export default async function PackagesPage() {
  const ctx = await requireCoach();
  const { t, locale } = await getI18n();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("package_templates")
    .select("id, name, description, session_count, price, validity_days, status")
    .eq("coach_id", ctx.coach.id)
    .order("status")
    .order("sort_order")
    .order("created_at");
  if (error) throw error;
  const templates: Template[] = data ?? [];

  const fields = (tpl?: Template) => {
    const id = tpl?.id ?? "new";
    return (
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t("manage.packageName")} htmlFor={`name-${id}`} className="sm:col-span-3"><Input id={`name-${id}`} name="name" defaultValue={tpl?.name} required minLength={2} maxLength={80} /></Field>
        <Field label={t("manage.sessionCount")} htmlFor={`count-${id}`}><Input id={`count-${id}`} name="session_count" type="number" min={1} max={500} defaultValue={tpl?.session_count} required dir="ltr" /></Field>
        <Field label={t("manage.price")} htmlFor={`price-${id}`}><Input id={`price-${id}`} name="price" type="number" min={0} step="0.01" defaultValue={tpl ? Number(tpl.price) : undefined} required dir="ltr" /></Field>
        <Field label={t("manage.validityDays")} htmlFor={`days-${id}`}><Input id={`days-${id}`} name="validity_days" type="number" min={1} max={1095} defaultValue={tpl?.validity_days} required dir="ltr" /></Field>
        <Field label={t("manage.description")} htmlFor={`desc-${id}`} className="sm:col-span-3"><Input id={`desc-${id}`} name="description" defaultValue={tpl?.description ?? ""} maxLength={300} /></Field>
      </div>
    );
  };

  return (
    <>
      <PageHeader title={t("nav.packages")} subtitle={t("manage.packagesHint")} />
      <div className="grid gap-12 lg:grid-cols-[1.25fr_1fr]">
        <section>
          {templates.length === 0 && <p className="text-muted">{t("manage.noTemplates")}</p>}
          <ul>
            {templates.map((tpl) => {
              const active = tpl.status === "active";
              return (
                <li key={tpl.id} className="grid grid-cols-[5.5rem_1fr] gap-x-5 border-b border-border py-6 first:pt-0 sm:grid-cols-[7rem_1fr]">
                  <Shirt value={tpl.session_count} label={t("common.sessionsCount", { count: tpl.session_count })} className={active ? "w-full" : "w-full opacity-45"} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-bold">{tpl.name}</h2>
                      {!active && <Badge>{t("manage.notOffered")}</Badge>}
                    </div>
                    <p>{t("manage.templateTerms", { count: tpl.session_count, days: tpl.validity_days })}</p>
                    <p className="text-2xl font-bold text-primary tabular">{formatCurrency(Number(tpl.price), locale)}</p>
                    {tpl.description && <p className="text-muted">{tpl.description}</p>}
                    <details className="mt-2">
                      <summary className="w-fit py-2 font-semibold text-primary underline underline-offset-4">{t("manage.editPackage")}</summary>
                      <div className="mt-3 space-y-6 rounded-xl bg-surface p-4">
                        <ActionForm action={saveTemplate.bind(null, tpl.id)} submitLabel={t("common.save")}>{fields(tpl)}</ActionForm>
                        <form action={setTemplateActive.bind(null, tpl.id, !active)} className="border-t border-border-strong pt-5">
                          <SubmitButton variant="secondary">{active ? t("manage.stopOffering") : t("manage.offerAgain")}</SubmitButton>
                        </form>
                      </div>
                    </details>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
        <section>
          <h2 className="mb-5 font-display text-4xl font-bold leading-none">{t("manage.newPackage")}</h2>
          <ActionForm action={saveTemplate.bind(null, null)} submitLabel={t("manage.newPackage")} size="lg" resetOnSuccess>{fields()}</ActionForm>
        </section>
      </div>
    </>
  );
}
