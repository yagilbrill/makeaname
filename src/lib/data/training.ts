import "server-only";
import { createClient } from "@/lib/supabase/server";

const failIfAny = (results: { error: unknown }[]) => {
  for (const r of results) if (r.error) throw r.error;
};

/** A player's program, topics and session summaries. RLS decides what the caller may see. */
export async function getPlayerTraining(playerId: string) {
  const supabase = await createClient();
  const [programs, topics, summaries] = await Promise.all([
    supabase
      .from("training_programs").select("id, title, goals, description, recommendations, progress, start_date, target_date, status")
      .eq("player_id", playerId).neq("status", "archived").order("created_at", { ascending: false }),
    supabase
      .from("player_learning_topics").select("id, topic_id, status, priority, coach_feedback, learning_topics(title, category)")
      .eq("player_id", playerId).order("updated_at", { ascending: false }),
    supabase
      .from("session_summaries")
      .select("id, session_id, objectives, achievements, improvements, recommended_exercises, next_session_prep, player_feedback, publication_status, training_sessions!inner(start_time)")
      .eq("player_id", playerId).order("training_sessions(start_time)", { ascending: false }).limit(10),
  ]);
  failIfAny([programs, topics, summaries]);
  const all = programs.data ?? [];
  const rank = { high: 0, medium: 1, low: 2 } as Record<string, number>;
  return {
    program: all.find((p) => p.status === "active") ?? all.find((p) => p.status === "draft") ?? null,
    finished: all.filter((p) => p.status === "completed"),
    topics: (topics.data ?? []).sort((a, b) => Number(a.status === "completed") - Number(b.status === "completed") || rank[a.priority] - rank[b.priority]),
    summaries: summaries.data ?? [],
  };
}

export async function getLearningTopics(coachId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("learning_topics").select("id, title, category").eq("coach_id", coachId).eq("active", true).order("category").order("title");
  if (error) throw error;
  return data;
}

export async function getProgramsOverview(coachId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("players")
    .select("id, first_name, last_name, training_programs(title, progress, target_date, status, created_at), player_learning_topics(status)")
    .eq("coach_id", coachId).in("status", ["active", "invited"]).order("first_name");
  if (error) throw error;
  return data.map((p) => {
    const program = p.training_programs.find((x) => x.status === "active") ?? p.training_programs.find((x) => x.status === "draft") ?? null;
    return {
      id: p.id,
      name: `${p.first_name} ${p.last_name}`,
      program,
      openTopics: p.player_learning_topics.filter((x) => x.status !== "completed").length,
      reinforce: p.player_learning_topics.filter((x) => x.status === "needs_reinforcement").length,
    };
  });
}

export async function getSessionForSummary(coachId: string, sessionId: string) {
  const supabase = await createClient();
  const [session, summary, notes, topics] = await Promise.all([
    supabase.from("training_sessions").select("id, player_id, start_time, end_time, status, plan, players(first_name, last_name)").eq("id", sessionId).eq("coach_id", coachId).maybeSingle(),
    supabase.from("session_summaries").select("*").eq("session_id", sessionId).maybeSingle(),
    supabase.from("session_private_notes").select("notes").eq("session_id", sessionId).maybeSingle(),
    supabase.from("session_topics").select("topic_id").eq("session_id", sessionId),
  ]);
  failIfAny([session, summary, notes, topics]);
  if (!session.data) return null;
  return { session: session.data, summary: summary.data, notes: notes.data?.notes ?? "", topicIds: (topics.data ?? []).map((t) => t.topic_id) };
}

export async function getCoachContent(coachId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("educational_content")
    .select("id, title, description, type, category, duration_minutes, visibility, content_assignments(completed_at, opened_at)")
    .eq("coach_id", coachId).order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function getContentForEdit(coachId: string, contentId: string | null) {
  const supabase = await createClient();
  const players = await supabase.from("players").select("id, first_name, last_name").eq("coach_id", coachId).in("status", ["active", "invited"]).order("first_name");
  if (players.error) throw players.error;
  const people = players.data.map((p) => ({ id: p.id, name: `${p.first_name} ${p.last_name}` }));
  if (!contentId) return { content: null, playerIds: [], topicIds: [], players: people };
  const [content, assigned, topics] = await Promise.all([
    supabase.from("educational_content").select("*").eq("id", contentId).eq("coach_id", coachId).maybeSingle(),
    supabase.from("content_assignments").select("player_id").eq("content_id", contentId),
    supabase.from("content_topics").select("topic_id").eq("content_id", contentId),
  ]);
  failIfAny([content, assigned, topics]);
  return {
    content: content.data,
    playerIds: (assigned.data ?? []).map((a) => a.player_id),
    topicIds: (topics.data ?? []).map((t) => t.topic_id),
    players: people,
  };
}

/** The player's library. RLS returns only content shared with them. */
export async function getPlayerContent(playerId: string) {
  const supabase = await createClient();
  const [content, progress] = await Promise.all([
    supabase.from("educational_content").select("id, title, description, type, category, duration_minutes").order("created_at", { ascending: false }),
    supabase.from("content_assignments").select("content_id, opened_at, completed_at, assigned_at").eq("player_id", playerId),
  ]);
  failIfAny([content, progress]);
  const state = new Map((progress.data ?? []).map((p) => [p.content_id, p]));
  return (content.data ?? [])
    .map((c) => ({ ...c, opened: Boolean(state.get(c.id)?.opened_at), completed: Boolean(state.get(c.id)?.completed_at) }))
    .sort((a, b) => Number(a.completed) - Number(b.completed));
}

export async function getPlayerContentItem(playerId: string, contentId: string) {
  const supabase = await createClient();
  const [content, progress] = await Promise.all([
    supabase.from("educational_content").select("id, title, description, type, category, external_url, body, storage_path, duration_minutes").eq("id", contentId).maybeSingle(),
    supabase.from("content_assignments").select("opened_at, completed_at").eq("player_id", playerId).eq("content_id", contentId).maybeSingle(),
  ]);
  failIfAny([content, progress]);
  if (!content.data) return null;
  let fileUrl: string | null = null;
  if (content.data.storage_path) {
    const signed = await supabase.storage.from("content").createSignedUrl(content.data.storage_path, 3600);
    fileUrl = signed.data?.signedUrl ?? null;
  }
  return { ...content.data, fileUrl, opened: Boolean(progress.data?.opened_at), completed: Boolean(progress.data?.completed_at) };
}
