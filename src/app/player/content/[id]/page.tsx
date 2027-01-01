import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Check, ExternalLink } from "lucide-react";
import { z } from "zod";
import { getI18n } from "@/i18n/server";
import { requirePlayer } from "@/lib/auth/session";
import { safeExternal, youtubeId } from "@/lib/content";
import { getPlayerContentItem } from "@/lib/data/training";
import { joinFacts } from "@/lib/format";
import { ActionForm } from "@/components/ui/action-form";
import { buttonClasses, ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { markFinished } from "../actions";
import { Opened } from "./opened";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.learning") };
}

export default async function ContentItemPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requirePlayer();
  const { t, dict } = await getI18n();
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const c = await getPlayerContentItem(ctx.player.id, id);
  if (!c) notFound();
  const video = youtubeId(c.external_url);
  const link = video ? null : safeExternal(c.external_url);
  const external = (href: string, label: string) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClasses("primary", "lg")}>
      <ExternalLink className="size-5 flip-rtl" aria-hidden />{label}
    </a>
  );
  return (
    <article className="max-w-3xl space-y-7">
      {!c.opened && <Opened id={c.id} />}
      <PageHeader
        title={<bdi>{c.title}</bdi>}
        subtitle={joinFacts([(dict.contentType as Record<string, string>)[c.type], c.category, c.duration_minutes && t("common.minutes", { count: c.duration_minutes })])}
      />
      {c.description && <p className="text-lg" dir="auto">{c.description}</p>}
      {video && (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${video}`}
          title={c.title}
          className="aspect-video w-full rounded-2xl bg-fg"
          allow="fullscreen; picture-in-picture; encrypted-media"
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      )}
      {link && external(link, t("training.openLink"))}
      {c.type === "image" && c.fileUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- short-lived signed address, must not be cached by the image optimiser
        <img src={c.fileUrl} alt={c.title} className="w-full rounded-2xl" />
      )}
      {c.type === "video_upload" && c.fileUrl && <video src={c.fileUrl} controls playsInline preload="metadata" className="w-full rounded-2xl bg-fg" />}
      {c.type === "pdf" && c.fileUrl && external(c.fileUrl, t("training.openFile"))}
      {c.storage_path && !c.fileUrl && <p role="alert" className="text-danger">{t("errors.file_unavailable")}</p>}
      {c.body && <div className="whitespace-pre-line text-lg leading-relaxed" dir="auto">{c.body}</div>}
      <div className="flex flex-wrap items-center gap-4 border-t border-border pt-6">
        {c.completed
          ? <p className="flex items-center gap-2 text-lg font-bold text-success"><Check className="size-6" aria-hidden />{t("training.finished")}</p>
          : <ActionForm action={markFinished.bind(null, c.id)} submitLabel={t("training.markFinished")} size="lg" />}
        <ButtonLink href="/player/content" variant="secondary" size="lg">{t("training.backToLibrary")}</ButtonLink>
      </div>
    </article>
  );
}
