import { notFound } from "next/navigation";
import { z } from "zod";
import { getI18n } from "@/i18n/server";
import { requireCoach } from "@/lib/auth/session";
import { getCoachContent, getContentForEdit, getLearningTopics } from "@/lib/data/training";
import { ActionForm } from "@/components/ui/action-form";
import { PageHeader } from "@/components/ui/page-header";
import { deleteContent } from "./actions";
import { ContentForm } from "./content-form";

export async function ContentEditor({ id }: { id: string | null }) {
  const ctx = await requireCoach();
  const { t } = await getI18n();
  if (id && !z.string().uuid().safeParse(id).success) notFound();
  const [data, topics, all] = await Promise.all([getContentForEdit(ctx.coach.id, id), getLearningTopics(ctx.coach.id), getCoachContent(ctx.coach.id)]);
  if (id && !data.content) notFound();
  return (
    <>
      <PageHeader title={t(id ? "training.editContent" : "training.addContent")} subtitle={data.content?.title} />
      <ContentForm
        coachId={ctx.coach.id}
        content={data.content}
        categories={[...new Set(all.map((c) => c.category).filter((c): c is string => Boolean(c)))]}
        players={data.players.map((p) => ({ id: p.id, label: p.name }))}
        playerIds={data.playerIds}
        topics={topics.map((x) => ({ id: x.id, label: x.title }))}
        topicIds={data.topicIds}
      />
      {id && (
        <details className="mt-12 max-w-3xl border-t border-border pt-4">
          <summary className="w-fit py-2 font-semibold text-danger underline underline-offset-4">{t("training.deleteContent")}</summary>
          <ActionForm action={deleteContent.bind(null, id)} submitLabel={t("training.deleteConfirm")} variant="danger" className="space-y-3 py-2">
            <p>{t("training.deleteHint")}</p>
          </ActionForm>
        </details>
      )}
    </>
  );
}
