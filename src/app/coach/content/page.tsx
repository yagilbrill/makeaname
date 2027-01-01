import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getI18n } from "@/i18n/server";
import type { TranslationKey } from "@/i18n/translate";
import { requireCoach } from "@/lib/auth/session";
import { getCoachContent } from "@/lib/data/training";
import { Badge } from "@/components/ui/badge";
import { joinFacts } from "@/lib/format";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.content") };
}

export default async function ContentPage() {
  const ctx = await requireCoach();
  const { t, dict } = await getI18n();
  const content = await getCoachContent(ctx.coach.id);
  return (
    <>
      <PageHeader
        title={t("nav.content")}
        subtitle={t("training.contentHint")}
        actions={<ButtonLink href="/coach/content/new" icon={<Plus className="size-5" aria-hidden />}>{t("training.addContent")}</ButtonLink>}
      />
      {content.length === 0 && <p className="text-lg">{t("training.noContentYet")}</p>}
      <ul data-testid="content-list">
        {content.map((c) => {
          const finished = c.content_assignments.filter((a) => a.completed_at).length;
          const visibility = c.visibility === "private" ? "selected" : c.visibility;
          return (
            <li key={c.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-border py-4">
              <div className="min-w-52 flex-1">
                <Link href={`/coach/content/${c.id}`} className="text-lg font-bold hover:underline"><bdi>{c.title}</bdi></Link>
                <p className="text-muted">
                  {joinFacts([(dict.contentType as Record<string, string>)[c.type], c.category, c.duration_minutes && t("common.minutes", { count: c.duration_minutes })])}
                </p>
              </div>
              {c.content_assignments.length > 0 && visibility !== "draft" && (
                <span>{t("training.finishedBy", { done: finished, total: c.content_assignments.length })}</span>
              )}
              <Badge tone={visibility === "draft" ? "warning" : visibility === "selected" ? "info" : "success"}>{t(`training.visibility_${visibility}` as TranslationKey)}</Badge>
              <ButtonLink href={`/coach/content/${c.id}`} size="sm" variant="secondary" className="hidden sm:inline-flex">{t("manage.editPackage")}</ButtonLink>
            </li>
          );
        })}
      </ul>
    </>
  );
}
