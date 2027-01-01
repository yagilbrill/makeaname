import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

interface Message {
  type: "summary_published" | "content_assigned";
  title: string;
  message: string;
  actionUrl: string;
  data: Record<string, string>;
  /** Makes repeats harmless: each player is told about the same thing once. */
  dedupeKey: string;
}

/** Takes back "new content" messages whose link no longer opens: for some players, or for everyone. */
export async function withdrawContentNotifications(coachId: string, contentId: string, playerIds?: string[]): Promise<void> {
  const query = createAdminClient()
    .from("notifications").delete().eq("coach_id", coachId).eq("type", "content_assigned").eq("data->>content_id", contentId);
  const { error } = await (playerIds ? query.in("dedupe_key", playerIds.map((p) => `content_assigned:${contentId}:${p}`)) : query);
  if (error) console.error("withdrawContentNotifications: could not remove", error.code);
}

/**
 * Notifies players who have an account. Callers must already have verified
 * that the players belong to this coach. A failed notification is logged and
 * never undoes the work it reports on.
 */
export async function notifyPlayers(coachId: string, playerIds: string[], message: Message): Promise<void> {
  if (playerIds.length === 0) return;
  const admin = createAdminClient();
  const { data: players, error: readError } = await admin
    .from("players").select("id, user_id").eq("coach_id", coachId).in("id", playerIds).not("user_id", "is", null);
  if (readError) return console.error("notifyPlayers: could not read players", readError.code);
  const rows = (players ?? []).map((p) => ({
    user_id: p.user_id!,
    coach_id: coachId,
    type: message.type,
    title: message.title,
    message: message.message,
    action_url: message.actionUrl,
    data: message.data,
    dedupe_key: `${message.dedupeKey}:${p.id}`,
  }));
  if (rows.length === 0) return;
  const { error } = await admin.from("notifications").upsert(rows, { onConflict: "dedupe_key", ignoreDuplicates: true });
  if (error) console.error("notifyPlayers: could not notify", error.code);
}
