import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { resolveCoachSettings, type CoachSettings } from "@/lib/settings/defaults";
import type { Tables } from "@/types/database";

export type Profile = Tables<"profiles">;
export type Coach = Tables<"coaches">;
export type Player = Tables<"players">;

export interface Branding {
  businessName: string;
  tagline: string | null;
  coachName: string | null;
  logoPath: string | null;
}

export interface SessionContext {
  userId: string;
  email: string;
  profile: Profile;
  role: "coach" | "player";
  coach: Coach | null;        // the coach's own business (coach role)
  player: Player | null;      // the player's own record (player role)
  branding: Branding;
  settings: CoachSettings;
}

function brandingFrom(coach: Pick<Coach, "business_name" | "tagline" | "coach_name" | "logo_path"> | null): Branding {
  return {
    businessName: coach?.business_name || publicEnv.appName,
    tagline: coach?.tagline ?? null,
    coachName: coach?.coach_name ?? null,
    logoPath: coach?.logo_path ?? null,
  };
}

/** Loads the signed-in user, their role and tenant. Cached per request. */
export const getSessionContext = cache(async (): Promise<SessionContext | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (!profile || profile.status !== "active") return null;

  if (profile.role === "coach") {
    const { data: coach } = await supabase.from("coaches").select("*").eq("user_id", user.id).maybeSingle();
    return {
      userId: user.id,
      email: user.email ?? profile.email,
      profile,
      role: "coach",
      coach: coach ?? null,
      player: null,
      branding: brandingFrom(coach ?? null),
      settings: resolveCoachSettings(coach?.settings),
    };
  }

  const { data: player } = await supabase.from("players").select("*").eq("user_id", user.id).maybeSingle();
  const { data: coach } = player
    ? await supabase
        .from("coaches")
        .select("business_name, tagline, coach_name, logo_path, settings")
        .eq("id", player.coach_id)
        .maybeSingle()
    : { data: null };

  return {
    userId: user.id,
    email: user.email ?? profile.email,
    profile,
    role: "player",
    coach: null,
    player: player ?? null,
    branding: brandingFrom(coach ?? null),
    settings: resolveCoachSettings(coach?.settings),
  };
});

export async function requireSession(): Promise<SessionContext> {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/auth/login");
  return ctx;
}

export async function requireCoach(): Promise<SessionContext & { coach: Coach }> {
  const ctx = await requireSession();
  if (ctx.role !== "coach") redirect("/player/dashboard");
  if (!ctx.coach) redirect("/auth/login?error=no_access");
  return ctx as SessionContext & { coach: Coach };
}

export async function requirePlayer(): Promise<SessionContext & { player: Player }> {
  const ctx = await requireSession();
  if (ctx.role !== "player") redirect("/coach/dashboard");
  if (!ctx.player || ctx.player.status === "archived") redirect("/auth/login?error=no_access");
  return ctx as SessionContext & { player: Player };
}
