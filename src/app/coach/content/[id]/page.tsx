import type { Metadata } from "next";
import { getI18n } from "@/i18n/server";
import { ContentEditor } from "../editor";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("training.editContent") };
}

export default async function EditContentPage({ params }: { params: Promise<{ id: string }> }) {
  return <ContentEditor id={(await params).id} />;
}
