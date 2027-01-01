"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/components/ui/action-form";
import { requireCoach } from "@/lib/auth/session";
import { toErrorCode } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { notifyPlayers } from "@/lib/notifications/send";
import { createClient } from "@/lib/supabase/server";
import { idList, learningTopicSchema, playerTopicSchema, programSchema, summarySchema } from "@/lib/validation/training";

const isUuid = (v: string) => z.string().uuid().safeParse(v).success;
const fail = (error: string): FormState => ({ ok: false, error });
const done = (): FormState => { revalidatePath("/", "layout"); return { ok: true }; };

async function ownsPlayer(coachId: string, playerId: string) {
  if (!isUuid(playerId)) return false;
  const supabase = await createClient();
  const { data } = await supabase.from("players").select("id").eq("id", playerId).eq("coach_id", coachId).maybeSingle();
  return Boolean(data);
}

export async function saveProgram(playerId: string, programId: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireCoach();
  const parsed = programSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success || (programId && !isUuid(programId))) return fail("validation");
  if (!(await ownsPlayer(ctx.coach.id, playerId))) return fail("player_not_found");
  const supabase = await createClient();
  const { data, error } = programId
    ? await supabase.from("training_programs").update(parsed.data).eq("id", programId).eq("player_id", playerId).eq("coach_id", ctx.coach.id).select("id").maybeSingle()
    : await supabase.from("training_programs").insert({ ...parsed.data, player_id: playerId, coach_id: ctx.coach.id }).select("id").single();
  if (error) return fail(toErrorCode(error));
  return data ? done() : fail("program_not_found");
}

export async function addPlayerTopic(playerId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireCoach();
  const topicId = String(formData.get("topic_id") ?? "");
  const parsed = playerTopicSchema.safeParse({ status: "not_started", priority: formData.get("priority") });
  if (!isUuid(topicId) || !parsed.success) return fail("validation");
  if (!(await ownsPlayer(ctx.coach.id, playerId))) return fail("player_not_found");
  const supabase = await createClient();
  const { data: topic } = await supabase.from("learning_topics").select("id").eq("id", topicId).eq("coach_id", ctx.coach.id).maybeSingle();
  if (!topic) return fail("validation");
  const { error } = await supabase
    .from("player_learning_topics")
    .upsert({ coach_id: ctx.coach.id, player_id: playerId, topic_id: topicId, priority: parsed.data.priority }, { onConflict: "player_id,topic_id", ignoreDuplicates: true });
  return error ? fail(toErrorCode(error)) : done();
}

export async function savePlayerTopic(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireCoach();
  const parsed = playerTopicSchema.safeParse(Object.fromEntries(formData));
  if (!isUuid(id) || !parsed.success) return fail("validation");
  const supabase = await createClient();
  const { error } = await supabase.from("player_learning_topics").update(parsed.data).eq("id", id).eq("coach_id", ctx.coach.id);
  return error ? fail(toErrorCode(error)) : done();
}

export async function removePlayerTopic(id: string): Promise<void> {
  const ctx = await requireCoach();
  if (!isUuid(id)) return;
  const supabase = await createClient();
  const { error } = await supabase.from("player_learning_topics").delete().eq("id", id).eq("coach_id", ctx.coach.id);
  if (error) throw error;
  revalidatePath("/", "layout");
}

export async function addLearningTopic(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireCoach();
  const parsed = learningTopicSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("validation");
  const supabase = await createClient();
  // Adding a topic that was hidden earlier brings it back with its history.
  const { error } = await supabase
    .from("learning_topics").upsert({ ...parsed.data, coach_id: ctx.coach.id, active: true }, { onConflict: "coach_id,title" });
  return error ? fail(toErrorCode(error)) : done();
}

/** Hidden, not deleted: players and past sessions keep their history of the topic. */
export async function hideLearningTopic(id: string): Promise<void> {
  const ctx = await requireCoach();
  if (!isUuid(id)) return;
  const supabase = await createClient();
  const { error } = await supabase.from("learning_topics").update({ active: false }).eq("id", id).eq("coach_id", ctx.coach.id);
  if (error) throw error;
  revalidatePath("/", "layout");
}

export async function saveSummary(sessionId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireCoach();
  const topicIds = idList(formData.getAll("topics"));
  const parsed = summarySchema.safeParse(Object.fromEntries(formData));
  if (!isUuid(sessionId) || !parsed.success || !topicIds.success) return fail("validation");
  const supabase = await createClient();
  const { data: session } = await supabase
    .from("training_sessions").select("id, player_id, start_time, status").eq("id", sessionId).eq("coach_id", ctx.coach.id).maybeSingle();
  if (!session) return fail("session_not_found");
  if (session.status !== "completed") return fail("summary_needs_completed");

  const { publish, private_notes, ...fields } = parsed.data;
  if (publish && !Object.values(fields).some(Boolean)) return fail("summary_empty");
  const { data: before } = await supabase.from("session_summaries").select("published_at, publication_status").eq("session_id", sessionId).maybeSingle();

  // Private notes first: if anything fails, nothing new has reached the player.
  const notes = await supabase.from("session_private_notes").upsert({ session_id: sessionId, coach_id: ctx.coach.id, notes: private_notes });
  if (notes.error) return fail(toErrorCode(notes.error));
  const cleared = topicIds.data.length
    ? await supabase.from("session_topics").delete().eq("session_id", sessionId).not("topic_id", "in", `(${topicIds.data.join(",")})`)
    : await supabase.from("session_topics").delete().eq("session_id", sessionId);
  if (cleared.error) return fail(toErrorCode(cleared.error));
  if (topicIds.data.length) {
    const added = await supabase.from("session_topics").upsert(topicIds.data.map((topic_id) => ({ session_id: sessionId, topic_id })), { ignoreDuplicates: true });
    if (added.error) return fail(toErrorCode(added.error));
  }
  const { error } = await supabase.from("session_summaries").upsert(
    {
      ...fields,
      session_id: sessionId,
      coach_id: ctx.coach.id,
      player_id: session.player_id,
      publication_status: publish ? "published" : "draft",
      published_at: publish ? (before?.published_at ?? new Date().toISOString()) : null,
    },
    { onConflict: "session_id" },
  );
  if (error) return fail(toErrorCode(error));
  if (publish && before?.publication_status !== "published") {
    await notifyPlayers(ctx.coach.id, [session.player_id], {
      type: "summary_published",
      title: "סיכום אימון חדש",
      message: `סיכום האימון מ-${formatDateTime(session.start_time, "he")} מחכה לך.`,
      actionUrl: "/player/program",
      data: { session_id: sessionId, start_time: session.start_time },
      dedupeKey: `summary_published:${sessionId}`,
    });
  }
  return done();
}
