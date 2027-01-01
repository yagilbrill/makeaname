"use server";

import { timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { isLocale, LOCALE_COOKIE } from "@/i18n/config";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoLoginEnabled, publicEnv } from "@/lib/env";
import { isWrongPortal } from "@/lib/portal";
import { rateLimit } from "@/lib/rate-limit";
import { hashInvitationToken, invitationState } from "@/lib/auth/invitations";
import {
  coachSignupSchema,
  emailSchema,
  loginSchema,
  safeNextPath,
  setPasswordSchema,
} from "@/lib/validation/auth";

export type AuthFormState = { error?: string; success?: string } | undefined;

async function clientKey(scope: string, extra = "") {
  const h = await headers();
  // Visitors can forge x-forwarded-for on hosts that append to it (Cloudflare), so the host's own header wins.
  const trusted = process.env.CLIENT_IP_HEADER;
  const ip = (trusted && h.get(trusted)) || h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  return `${scope}:${ip}:${extra}`;
}

/** After sign-in: adopt the user's saved language and go to their portal. */
type ServerClient = Awaited<ReturnType<typeof createClient>>;

async function finishSignIn(supabase: ServerClient, next: string | null): Promise<never> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  const { data: profile } = await supabase.from("profiles").select("role, locale, status").eq("id", user.id).maybeSingle();
  if (!profile || profile.status !== "active") {
    await supabase.auth.signOut();
    redirect("/auth/login?error=no_access");
  }
  if (isWrongPortal(profile.role)) {
    // Local scope: do not end this user's session in their own portal.
    await supabase.auth.signOut({ scope: "local" });
    redirect("/auth/login?error=wrong_portal");
  }
  if (isLocale(profile.locale)) {
    (await cookies()).set(LOCALE_COOKIE, profile.locale, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
  }
  const home = profile.role === "coach" ? "/coach/dashboard" : "/player/dashboard";
  const target = next && next.startsWith(profile.role === "coach" ? "/coach" : "/player") ? next : home;
  redirect(target);
}

export async function signIn(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { error: "invalidCredentials" };
  if (!rateLimit(await clientKey("login", parsed.data.email), 8, 10 * 60_000)) return { error: "rateLimited" };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: error.status === 429 ? "rateLimited" : "invalidCredentials" };
  return finishSignIn(supabase, safeNextPath(formData.get("next")));
}

/** Development-only shortcut to switch between coach and player experiences. */
export async function demoSignIn(formData: FormData): Promise<void> {
  if (!isDemoLoginEnabled()) redirect("/auth/login");
  const email = emailSchema.safeParse(formData.get("email"));
  if (!email.success || !email.data.endsWith("@makeaname.dev")) redirect("/auth/login");
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  const { error } = await supabase.auth.signInWithPassword({ email: email.data, password: "demo1234" });
  if (error) redirect("/auth/login?error=demo");
  await finishSignIn(supabase, null);
}

export async function requestPasswordReset(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = emailSchema.safeParse(formData.get("email"));
  // Same response whether or not the address exists (no account enumeration).
  if (!email.success) return { success: "resetSent" };
  if (!rateLimit(await clientKey("reset", email.data), 3, 15 * 60_000)) return { error: "rateLimited" };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${publicEnv.appUrl}/auth/callback?next=/auth/reset-password`,
  });
  return { success: "resetSent" };
}

export async function updatePassword(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = setPasswordSchema.safeParse({ password: formData.get("password"), confirm: formData.get("confirm") });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.path[0] === "confirm" ? "passwordMismatch" : "passwordTooShort" };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "invalidCredentials" };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: "passwordTooShort" };
  return finishSignIn(supabase, null);
}

/**
 * Accept a player invitation: single use, expiring, token stored only as a
 * hash. The invitation is claimed atomically (accepted_at IS NULL guard)
 * before the account is created, so two concurrent submissions cannot both
 * succeed.
 */
export async function activateAccount(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const token = String(formData.get("token") ?? "");
  const parsed = setPasswordSchema.safeParse({ password: formData.get("password"), confirm: formData.get("confirm") });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.path[0] === "confirm" ? "passwordMismatch" : "passwordTooShort" };
  }
  if (!token || !rateLimit(await clientKey("activate"), 10, 15 * 60_000)) return { error: "activateInvalid" };

  const admin = createAdminClient();
  const { data: invitation } = await admin
    .from("player_invitations")
    .select("id, player_id, email, expires_at, accepted_at, revoked_at")
    .eq("token_hash", hashInvitationToken(token))
    .maybeSingle();
  if (!invitation || invitationState(invitation) !== "valid") return { error: "activateInvalid" };

  const { data: claimed } = await admin
    .from("player_invitations")
    .update({ accepted_at: new Date().toISOString() })
    .eq("id", invitation.id)
    .is("accepted_at", null)
    .select("id")
    .maybeSingle();
  if (!claimed) return { error: "activateInvalid" };

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: invitation.email,
    password: parsed.data.password,
    email_confirm: true,
    app_metadata: { role: "player" },
  });
  if (createError || !created.user) {
    await admin.from("player_invitations").update({ accepted_at: null }).eq("id", invitation.id);
    return { error: createError?.code === "email_exists" ? "emailTaken" : "activateInvalid" };
  }

  await admin
    .from("players")
    .update({ user_id: created.user.id, status: "active" })
    .eq("id", invitation.player_id)
    .is("user_id", null);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: invitation.email, password: parsed.data.password });
  if (error) redirect("/auth/login");
  return finishSignIn(supabase, "/player/dashboard");
}

function codesMatch(provided: string, expected: string) {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Coach accounts are provisioned server-side only. The role is written to
 * app_metadata with the service role; users can never self-assign it.
 */
export async function signUpCoach(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const expected = process.env.COACH_SIGNUP_CODE;
  if (!expected) return { error: "invalidSignupCode" };
  const parsed = coachSignupSchema.safeParse({
    coachName: formData.get("coachName"),
    businessName: formData.get("businessName"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirm: formData.get("confirm"),
    code: formData.get("code"),
  });
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    return { error: field === "confirm" ? "passwordMismatch" : field === "password" ? "passwordTooShort" : "invalidCredentials" };
  }
  if (!rateLimit(await clientKey("coach-signup"), 5, 60 * 60_000)) return { error: "rateLimited" };
  if (!codesMatch(parsed.data.code, expected)) return { error: "invalidSignupCode" };

  const admin = createAdminClient();
  const { data: created, error } = await admin.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
    app_metadata: { role: "coach" },
    user_metadata: { full_name: parsed.data.coachName },
  });
  if (error || !created.user) return { error: error?.code === "email_exists" ? "emailTaken" : "invalidCredentials" };

  const { error: coachError } = await admin.from("coaches").insert({
    user_id: created.user.id,
    coach_name: parsed.data.coachName,
    business_name: parsed.data.businessName,
    email: parsed.data.email,
  });
  if (coachError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return { error: "invalidCredentials" };
  }

  const supabase = await createClient();
  await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  return finishSignIn(supabase, "/coach/dashboard");
}
