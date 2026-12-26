import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * Everything on the player home screen. Runs as the player under RLS, so
 * only the player's own rows are ever returned (private coach notes live in
 * separate tables the player cannot read).
 */
export async function getPlayerHome(playerId: string, now = new Date()) {
  const supabase = await createClient();
  const [packages, nextSession, program, topics, feedback, assignments, generalContent, notifications] = await Promise.all([
    supabase
      .from("player_packages")
      .select("id, name, status, total_credits, used_credits, reserved_credits, expires_at, created_at")
      .eq("player_id", playerId)
      .in("status", ["active", "pending_payment", "frozen", "expired", "completed"])
      .order("created_at", { ascending: false }),
    supabase
      .from("training_sessions")
      .select("id, start_time, end_time, status, training_type, plan, training_locations(name, address)")
      .eq("player_id", playerId)
      .in("status", ["scheduled", "pending_approval"])
      .gte("start_time", now.toISOString())
      .order("start_time")
      .limit(1)
      .maybeSingle(),
    supabase
      .from("training_programs")
      .select("id, title, goals, description, recommendations, progress, target_date")
      .eq("player_id", playerId)
      .eq("status", "active")
      .order("start_date", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("player_learning_topics")
      .select("id, status, priority, learning_topics(title, category)")
      .eq("player_id", playerId)
      .order("priority"),
    supabase
      .from("session_summaries")
      .select("player_feedback, published_at, training_sessions(start_time)")
      .eq("player_id", playerId)
      .eq("publication_status", "published")
      .not("player_feedback", "is", null)
      .order("published_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("content_assignments")
      .select("opened_at, completed_at, educational_content(id, title, description, type, category, external_url, duration_minutes)")
      .eq("player_id", playerId)
      .order("assigned_at", { ascending: false })
      .limit(6),
    supabase
      .from("educational_content")
      .select("id, title, description, type, category, external_url, duration_minutes")
      .eq("visibility", "all_active")
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("notifications")
      .select("id, type, title, message, action_url, data, read_at, created_at")
      .order("created_at", { ascending: false })
      .limit(3),
  ]);
  for (const r of [packages, nextSession, program, topics, feedback, assignments, generalContent, notifications]) {
    if (r.error) throw r.error;
  }

  // Merge assigned + general content, assigned first, without duplicates.
  type ContentRow = {
    id: string; title: string; description: string | null; type: string; category: string | null;
    external_url: string | null; duration_minutes: number | null; opened: boolean; completed: boolean;
  };
  const content: ContentRow[] = [];
  const seen = new Set<string>();
  for (const a of assignments.data ?? []) {
    const c = a.educational_content;
    if (!c || seen.has(c.id)) continue;
    seen.add(c.id);
    content.push({ ...c, opened: Boolean(a.opened_at), completed: Boolean(a.completed_at) });
  }
  for (const c of generalContent.data ?? []) {
    if (seen.has(c.id)) continue;
    seen.add(c.id);
    content.push({ ...c, opened: false, completed: false });
  }

  return {
    packages: packages.data ?? [],
    nextSession: nextSession.data,
    program: program.data,
    topics: topics.data ?? [],
    feedback: feedback.data,
    content: content.slice(0, 6),
    notifications: notifications.data ?? [],
  };
}
