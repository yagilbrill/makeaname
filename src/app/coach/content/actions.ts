"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/components/ui/action-form";
import { requireCoach } from "@/lib/auth/session";
import { linkType, safeExternal, uploadedFileType } from "@/lib/content";
import { toErrorCode } from "@/lib/errors";
import { notifyPlayers, withdrawContentNotifications } from "@/lib/notifications/send";
import { createClient } from "@/lib/supabase/server";
import { contentSchema, idList, trainingErrorCode } from "@/lib/validation/training";

const fail = (error: string): FormState => ({ ok: false, error });
const isUuid = (v: string) => z.string().uuid().safeParse(v).success;

export async function saveContent(contentId: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireCoach();
  const coachId = ctx.coach.id;
  const parsed = contentSchema.safeParse(Object.fromEntries(formData));
  const playerIds = idList(formData.getAll("players"));
  const topicIds = idList(formData.getAll("topics"));
  if (!parsed.success) return fail(trainingErrorCode(parsed.error));
  if ((contentId && !isUuid(contentId)) || !playerIds.success || !topicIds.success) return fail("validation");
  const { format, text_type, external_url, body, storage_path, ...common } = parsed.data;
  if (common.visibility === "selected" && playerIds.data.length === 0) return fail("choose_players");

  const url = format === "link" ? safeExternal(external_url) : null;
  const fileType = format === "file" ? uploadedFileType(storage_path!, coachId) : null;
  if (format === "file" && !fileType) return fail("file_required");
  const row = {
    ...common,
    type: url ? linkType(url) : (fileType ?? text_type),
    external_url: url,
    body: format === "text" ? body : null,
    storage_path: format === "file" ? storage_path : null,
  };

  const supabase = await createClient();
  const previous = contentId
    ? await supabase.from("educational_content").select("id, storage_path").eq("id", contentId).eq("coach_id", coachId).maybeSingle()
    : null;
  if (contentId && !previous?.data) return fail("content_not_found");
  const saved = contentId
    ? await supabase.from("educational_content").update(row).eq("id", contentId).eq("coach_id", coachId).select("id").single()
    : await supabase.from("educational_content").insert({ ...row, coach_id: coachId }).select("id").single();
  if (saved.error) return fail(toErrorCode(saved.error));
  const id = saved.data.id;

  await supabase.from("content_topics").delete().eq("content_id", id);
  if (topicIds.data.length) {
    const { error } = await supabase.from("content_topics").insert(topicIds.data.map((topic_id) => ({ content_id: id, topic_id })));
    if (error) return fail(toErrorCode(error));
  }

  if (common.visibility === "selected") {
    const { data: current } = await supabase.from("content_assignments").select("player_id").eq("content_id", id);
    const had = new Set((current ?? []).map((a) => a.player_id));
    const added = playerIds.data.filter((p) => !had.has(p));
    const removed = [...had].filter((p) => !playerIds.data.includes(p));
    if (removed.length) {
      const { error } = await supabase.from("content_assignments").delete().eq("content_id", id).in("player_id", removed);
      if (error) return fail(toErrorCode(error));
      await withdrawContentNotifications(coachId, id, removed);
    }
    if (added.length) {
      // RLS refuses players who belong to another coach.
      const { error } = await supabase.from("content_assignments").insert(added.map((player_id) => ({ content_id: id, player_id })));
      if (error) return fail(toErrorCode(error));
      await notifyPlayers(coachId, added, {
        type: "content_assigned",
        title: "תוכן חדש עבורך",
        message: `המאמן שיתף איתך תוכן חדש: "${common.title}"`,
        actionUrl: `/player/content/${id}`,
        data: { content_id: id, content_title: common.title },
        dedupeKey: `content_assigned:${id}`,
      });
    }
  }

  const oldPath = previous?.data?.storage_path;
  if (oldPath && oldPath !== row.storage_path) await supabase.storage.from("content").remove([oldPath]);
  revalidatePath("/", "layout");
  redirect("/coach/content");
}

export async function deleteContent(contentId: string, _prev: FormState, _formData: FormData): Promise<FormState> {
  void _formData;
  const ctx = await requireCoach();
  if (!isUuid(contentId)) return fail("validation");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("educational_content").delete().eq("id", contentId).eq("coach_id", ctx.coach.id).select("storage_path").maybeSingle();
  if (error) return fail(toErrorCode(error));
  if (!data) return fail("content_not_found");
  await withdrawContentNotifications(ctx.coach.id, contentId);
  if (data.storage_path) await supabase.storage.from("content").remove([data.storage_path]);
  revalidatePath("/", "layout");
  redirect("/coach/content");
}
