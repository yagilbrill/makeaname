import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { requirePlayer } from "@/lib/auth/session";
import { cn } from "@/lib/cn";
import { getPlayerContent } from "@/lib/data/training";
import { joinFacts } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.learning") };
}

export default async function PlayerContentPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const ctx = await requirePlayer();
  const { t, dict } = await getI18n();
  const content = await getPlayerContent(ctx.player.id);
  const categories = [...new Set(content.map((c) => c.category).filter((c): c is string => Boolean(c)))];
  const requested = (await searchParams).category;
  const category = categories.find((c) => c === requested) ?? null;
  const rows = content.filter((c) => !category || c.category === category);
  return (
    <>
      <PageHeader title={t("nav.learning")} subtitle={t("training.libraryHint")} />
      {categories.length > 1 && (
        <nav className="mb-4 flex flex-wrap gap-2" aria-label={t("training.category")}>
          {[null, ...categories].map((c) => (
            <Link
              key={c ?? "all"}
              href={c ? `/player/content?category=${encodeURIComponent(c)}` : "/player/content"}
              aria-current={category === c ? "true" : undefined}
              className={cn("rounded-lg border px-3 py-2 font-semibold", category === c ? "border-primary bg-primary text-white" : "border-border-strong hover:bg-primary-soft")}
            >
              {c ?? t("common.all")}
            </Link>
          ))}
        </nav>
      )}
      {content.length === 0 && <p className="text-lg">{t("playerHome.noContent")}</p>}
      <ul data-testid="library">
        {rows.map((c) => (
          <li key={c.id} className="border-b border-border">
            <Link href={`/player/content/${c.id}`} className="flex items-center justify-between gap-4 py-4 hover:bg-surface">
              <span className="min-w-0">
                <bdi className="block text-xl font-bold">{c.title}</bdi>
                {c.description && <bdi className="block">{c.description}</bdi>}
                <span className="block text-muted">{joinFacts([(dict.contentType as Record<string, string>)[c.type], c.duration_minutes && t("common.minutes", { count: c.duration_minutes })])}</span>
              </span>
              {c.completed
                ? <span className="flex shrink-0 items-center gap-1 font-semibold text-success"><Check className="size-5" aria-hidden />{t("training.finished")}</span>
                : !c.opened && <Badge tone="info">{t("training.new")}</Badge>}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
