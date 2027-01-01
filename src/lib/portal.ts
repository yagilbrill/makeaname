/**
 * Optional single-portal mode. By default one server hosts both portals. When
 * NEXT_PUBLIC_APP_PORTAL is "coach" or "player" the server hosts only that one,
 * so the two can run side by side on different ports (`npm run dev:portals`).
 */
export type PortalRole = "coach" | "player";

export function parsePortal(value: string | undefined): PortalRole | null {
  return value === "coach" || value === "player" ? value : null;
}

export const activePortal = parsePortal(process.env.NEXT_PUBLIC_APP_PORTAL);

/** Browsers share cookies between ports of one host, so each portal needs its own names. */
export function portalCookieName(base: string, portal: PortalRole | null = activePortal): string {
  return portal ? `${base}-${portal}` : base;
}

/** Undefined keeps Supabase's default cookie name (both portals on one server). */
export const sessionCookieOptions = activePortal ? { name: portalCookieName("sb-makeaname") } : undefined;

export function isWrongPortal(role: string | null, portal: PortalRole | null = activePortal): boolean {
  return portal !== null && role !== portal;
}
