"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/components/ui/action-form";
import { requireCoach } from "@/lib/auth/session";
import { toErrorCode } from "@/lib/errors";
import { addDaysToKey, zonedDateTime, zonedMidnight } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import {
  calendarErrorCode, coachBookingSchema, exceptionSchema, hoursSchema, locationSchema, moveSchema, planSchema,
} from "@/lib/validation/calendar";

const isUuid = (v: string) => z.string().uuid().safeParse(v).success;
const fail = (error: string): FormState => ({ ok: false, error });
const refresh = () => revalidatePath("/", "layout");

export async function bookForPlayer(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireCoach();
  const parsed = coachBookingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("validation");
  const v = parsed.data;
  const start = zonedDateTime(v.date, v.time);
  if (start <= new Date()) return fail("time_in_past");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("book_session", {
    p_start_time: start.toISOString(),
    p_player_id: v.player_id,
    p_location_id: v.location_id ?? undefined,
    p_plan: v.plan ?? undefined,
    p_idempotency_key: v.idempotency_key,
  });
  if (error) return fail(toErrorCode(error));
  refresh();
  redirect(`/coach/calendar?day=${v.date}&session=${data}`);
}

export async function moveSession(sessionId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireCoach();
  const parsed = moveSchema.safeParse(Object.fromEntries(formData));
  if (!isUuid(sessionId) || !parsed.success) return fail("validation");
  const start = zonedDateTime(parsed.data.date, parsed.data.time);
  if (start <= new Date()) return fail("time_in_past");
  const supabase = await createClient();
  const { error } = await supabase.rpc("reschedule_session", { p_session_id: sessionId, p_new_start: start.toISOString() });
  if (error) return fail(toErrorCode(error));
  refresh();
  redirect(`/coach/calendar?day=${parsed.data.date}&session=${sessionId}`);
}

export async function savePlan(sessionId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireCoach();
  const parsed = planSchema.safeParse(Object.fromEntries(formData));
  if (!isUuid(sessionId) || !parsed.success) return fail("validation");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("training_sessions").update({ plan: parsed.data.plan }).eq("id", sessionId).eq("coach_id", ctx.coach.id).select("id").maybeSingle();
  if (error) return fail(toErrorCode(error));
  if (!data) return fail("session_not_found");
  refresh();
  return { ok: true };
}

export async function markNoShow(sessionId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireCoach();
  if (!isUuid(sessionId)) return fail("validation");
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_no_show", { p_session_id: sessionId, p_charge: formData.get("charge") === "on" });
  if (error) return fail(toErrorCode(error));
  refresh();
  return { ok: true };
}

export async function resolveCancellation(sessionId: string, charge: boolean, _prev: FormState, _formData: FormData): Promise<FormState> {
  void _formData;
  await requireCoach();
  if (!isUuid(sessionId)) return fail("validation");
  const supabase = await createClient();
  const { error } = await supabase.rpc("resolve_cancellation_request", { p_session_id: sessionId, p_charge: charge });
  if (error) return fail(toErrorCode(error));
  refresh();
  return { ok: true };
}

/** Overlapping windows would offer players clashing start times, so they are refused. */
export async function addHours(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireCoach();
  const parsed = hoursSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(calendarErrorCode(parsed.error));
  const v = parsed.data;
  const supabase = await createClient();
  const { data: clash, error: readError } = await supabase
    .from("availability_rules").select("id").eq("coach_id", ctx.coach.id).eq("active", true).eq("day_of_week", v.day_of_week)
    .lt("start_time", v.end_time).gt("end_time", v.start_time).limit(1);
  if (readError) return fail(toErrorCode(readError));
  if (clash.length > 0) return fail("hours_overlap");
  const { error } = await supabase.from("availability_rules").insert({ ...v, coach_id: ctx.coach.id });
  if (error) return fail(toErrorCode(error));
  refresh();
  return { ok: true };
}

export async function addException(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireCoach();
  const parsed = exceptionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(calendarErrorCode(parsed.error));
  const v = parsed.data;
  const lastDay = v.to_date ?? v.from_date;
  const start = v.from_time ? zonedDateTime(v.from_date, v.from_time) : zonedMidnight(v.from_date);
  const end = v.to_time ? zonedDateTime(lastDay, v.to_time) : zonedMidnight(addDaysToKey(lastDay, 1));
  if (end <= start) return fail("invalid_time_range");
  if (end <= new Date()) return fail("time_in_past");
  const supabase = await createClient();
  const { error } = await supabase.from("availability_exceptions").insert({
    coach_id: ctx.coach.id, type: v.type, title: v.title, start_time: start.toISOString(), end_time: end.toISOString(),
  });
  if (error) return fail(toErrorCode(error));
  refresh();
  return { ok: true };
}

export async function removeHours(id: string): Promise<void> {
  const ctx = await requireCoach();
  if (!isUuid(id)) return;
  const supabase = await createClient();
  const { error } = await supabase.from("availability_rules").delete().eq("id", id).eq("coach_id", ctx.coach.id);
  if (error) throw error;
  refresh();
}

export async function removeException(id: string): Promise<void> {
  const ctx = await requireCoach();
  if (!isUuid(id)) return;
  const supabase = await createClient();
  const { error } = await supabase.from("availability_exceptions").delete().eq("id", id).eq("coach_id", ctx.coach.id);
  if (error) throw error;
  refresh();
}

export async function addLocation(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireCoach();
  const parsed = locationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("validation");
  const supabase = await createClient();
  const { error } = await supabase.from("training_locations").insert({ ...parsed.data, coach_id: ctx.coach.id });
  if (error) return fail(toErrorCode(error));
  refresh();
  return { ok: true };
}

export async function makeUsualLocation(id: string): Promise<void> {
  const ctx = await requireCoach();
  if (!isUuid(id)) return;
  const supabase = await createClient();
  const table = () => supabase.from("training_locations");
  const { data: target } = await table().select("id").eq("id", id).eq("coach_id", ctx.coach.id).eq("active", true).maybeSingle();
  if (!target) return;
  const cleared = await table().update({ is_default: false }).eq("coach_id", ctx.coach.id).eq("is_default", true);
  if (cleared.error) throw cleared.error;
  const { error } = await table().update({ is_default: true }).eq("id", id).eq("coach_id", ctx.coach.id);
  if (error) throw error;
  refresh();
}

/** Hides a location. Refused while working hours use it: players could not book those hours. */
export async function removeLocation(id: string, _prev: FormState, _formData: FormData): Promise<FormState> {
  void _formData;
  const ctx = await requireCoach();
  if (!isUuid(id)) return fail("validation");
  const supabase = await createClient();
  const { data: used, error: readError } = await supabase
    .from("availability_rules").select("id").eq("coach_id", ctx.coach.id).eq("location_id", id).eq("active", true).limit(1);
  if (readError) return fail(toErrorCode(readError));
  if (used.length > 0) return fail("location_in_use");
  const { error } = await supabase
    .from("training_locations").update({ active: false }).eq("id", id).eq("coach_id", ctx.coach.id).eq("is_default", false);
  if (error) return fail(toErrorCode(error));
  refresh();
  return { ok: true };
}
