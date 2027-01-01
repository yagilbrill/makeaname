import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getI18n } from "@/i18n/server";
import { requireCoach } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/page-header";
import { updatePlayer } from "../../actions";
import { PlayerForm } from "../../player-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("manage.editPlayer") };
}

export default async function EditPlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireCoach();
  const { t } = await getI18n();
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const { data: player, error } = await supabase.from("players").select("*").eq("id", id).eq("coach_id", ctx.coach.id).maybeSingle();
  if (error) throw error;
  if (!player) notFound();
  return (
    <>
      <PageHeader title={t("manage.editPlayer")} subtitle={`${player.first_name} ${player.last_name}`} />
      <PlayerForm action={updatePlayer.bind(null, player.id)} player={player} />
    </>
  );
}
