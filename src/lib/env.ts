/**
 * Environment access. Public values (NEXT_PUBLIC_*) may reach the browser;
 * everything else is read only on the server (see lib/supabase/admin.ts).
 */
function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}. See .env.example.`);
  }
  return value;
}

export const publicEnv = {
  get supabaseUrl() {
    return required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
  },
  get supabasePublishableKey() {
    return required(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    );
  },
  get appUrl() {
    return process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  },
  /** Fallback brand name before a coach has configured their own. */
  get appName() {
    return process.env.NEXT_PUBLIC_APP_NAME || "MakeAName";
  },
};

/** Where players open the app. Differs from appUrl only when each portal has its own server. */
export function playerAppUrl(): string {
  return process.env.PLAYER_APP_URL || publicEnv.appUrl;
}

/**
 * Demo quick-login is available only in local development, and only when
 * explicitly enabled. It is impossible to enable in a production build.
 */
export function isDemoLoginEnabled(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN === "true";
}
