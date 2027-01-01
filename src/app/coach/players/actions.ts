"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/components/ui/action-form";
import { generateInvitationToken, hashInvitationToken, invitationExpiry } from "@/lib/auth/invitations";
import { requireCoach } from "@/lib/auth/session";
import { playerAppUrl } from "@/lib/env";
import { toErrorCode } from "@/lib/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  assignSchema, packageChangeSchema, PAYMENT_METHODS, playerSchema, playerStatusSchema, validationCode,
} from "@/lib/validation/management";

const isUuid = (v: string) => z.string().uuid().safeParse(v).success;
const invalid: FormState = { ok: false, error: "validation" };

function playerError(error: { code?: string; message?: string }): FormState {
  return { ok: false, error: error.code === "23505" ? "email_in_use" : toErrorCode(error) };
}

export async function createPlayer(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireCoach();
  const parsed = playerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: validationCode(parsed.error) };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("players")
    .insert({ ...parsed.data, coach_id: ctx.coach.id })
    .select("id")
    .single();
  if (error) return playerError(error);
  revalidatePath("/coach", "layout");
  redirect(`/coach/players/${data.id}`);
}

export async function updatePlayer(playerId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireCoach();
  const parsed = playerSchema.safeParse(Object.fromEntries(formData));
  if (!isUuid(playerId)) return invalid;
  if (!parsed.success) return { ok: false, error: validationCode(parsed.error) };
  // Absent for invited players: their status changes when they accept.
  const rawStatus = formData.get("status");
  const status = rawStatus === null ? null : playerStatusSchema.safeParse(rawStatus);
  if (status && !status.success) return invalid;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("players")
    .update({ ...parsed.data, ...(status ? { status: status.data } : {}) })
    .eq("id", playerId)
    .eq("coach_id", ctx.coach.id)
    .select("id")
    .maybeSingle();
  if (error) return playerError(error);
  if (!data) return { ok: false, error: "player_not_found" };
  revalidatePath("/coach", "layout");
  redirect(`/coach/players/${playerId}`);
}

export async function savePlayerNotes(playerId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireCoach();
  const notes = z.string().trim().max(5000).safeParse(formData.get("notes"));
  if (!isUuid(playerId) || !notes.success) return invalid;
  const supabase = await createClient();
  const { data: player } = await supabase.from("players").select("id").eq("id", playerId).eq("coach_id", ctx.coach.id).maybeSingle();
  if (!player) return { ok: false, error: "player_not_found" };
  const { error } = await supabase
    .from("player_private_notes")
    .upsert({ player_id: playerId, coach_id: ctx.coach.id, notes: notes.data });
  if (error) return { ok: false, error: toErrorCode(error) };
  revalidatePath(`/coach/players/${playerId}`);
  return { ok: true };
}

export type InviteResult = { ok: true; link: string } | { ok: false; error: string };

/**
 * Creates a single-use activation link and replaces any earlier open one.
 * The link is returned once: only the token's hash is stored.
 */
export async function createInvitation(playerId: string): Promise<InviteResult> {
  const ctx = await requireCoach();
  if (!isUuid(playerId)) return { ok: false, error: "validation" };
  const supabase = await createClient();
  const { data: player } = await supabase
    .from("players")
    .select("id, email, user_id, status")
    .eq("id", playerId)
    .eq("coach_id", ctx.coach.id)
    .maybeSingle();
  if (!player) return { ok: false, error: "player_not_found" };
  if (player.user_id) return { ok: false, error: "already_joined" };
  if (!player.email) return { ok: false, error: "email_required" };

  // Ownership is verified above; invitations are writable by the service role only.
  const admin = createAdminClient();
  const now = new Date();
  const { error: revokeError } = await admin
    .from("player_invitations")
    .update({ revoked_at: now.toISOString() })
    .eq("player_id", player.id)
    .is("accepted_at", null)
    .is("revoked_at", null);
  if (revokeError) return { ok: false, error: "unknown" };
  const token = generateInvitationToken();
  const { error } = await admin.from("player_invitations").insert({
    coach_id: ctx.coach.id,
    player_id: player.id,
    email: player.email,
    token_hash: hashInvitationToken(token),
    expires_at: invitationExpiry(now).toISOString(),
    created_by: ctx.userId,
  });
  if (error) return { ok: false, error: "unknown" };
  revalidatePath(`/coach/players/${playerId}`);
  return { ok: true, link: `${playerAppUrl()}/auth/activate?token=${token}` };
}

export async function assignPackage(playerId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireCoach();
  const parsed = assignSchema.safeParse(Object.fromEntries(formData));
  if (!isUuid(playerId)) return invalid;
  if (!parsed.success) return { ok: false, error: validationCode(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.rpc("assign_package", {
    p_player_id: playerId,
    p_template_id: parsed.data.template_id,
    p_mark_paid: parsed.data.paid,
    p_method: parsed.data.method,
    p_amount: parsed.data.amount,
    p_notes: parsed.data.notes ?? undefined,
    p_idempotency_key: parsed.data.idempotency_key,
  });
  if (error) return { ok: false, error: toErrorCode(error) };
  revalidatePath("/coach", "layout");
  return { ok: true };
}

export async function confirmPayment(paymentId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireCoach();
  const method = z.enum(PAYMENT_METHODS).safeParse(formData.get("method"));
  if (!isUuid(paymentId) || !method.success) return invalid;
  const supabase = await createClient();
  const { error } = await supabase.rpc("confirm_manual_payment", { p_payment_id: paymentId, p_method: method.data });
  if (error) return { ok: false, error: toErrorCode(error) };
  revalidatePath("/coach", "layout");
  return { ok: true };
}

export async function changePackage(packageId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireCoach();
  const parsed = packageChangeSchema.safeParse(Object.fromEntries(formData));
  if (!isUuid(packageId)) return invalid;
  if (!parsed.success) return { ok: false, error: validationCode(parsed.error) };
  const supabase = await createClient();
  const base = { p_package_id: packageId, p_reason: parsed.data.reason };
  const change = parsed.data;
  const { error } =
    change.change === "adjust" ? await supabase.rpc("adjust_package_credits", { ...base, p_delta: change.delta })
    : change.change === "extend" ? await supabase.rpc("extend_package", { ...base, p_new_expiry: change.expiry })
    : change.change === "cancel" ? await supabase.rpc("cancel_package", base)
    : await supabase.rpc("set_package_frozen", { ...base, p_frozen: change.change === "freeze" });
  if (error) return { ok: false, error: toErrorCode(error) };
  revalidatePath("/coach", "layout");
  return { ok: true };
}
