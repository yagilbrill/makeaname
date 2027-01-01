import { NextResponse, type NextRequest } from "next/server";
import { isWrongPortal } from "@/lib/portal";
import { updateSession } from "@/lib/supabase/proxy";

const PUBLIC_PREFIXES = ["/auth", "/api/webhooks", "/api/cron", "/api/health"];

function redirectTo(request: NextRequest, pathname: string, from: NextResponse) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  const redirect = NextResponse.redirect(url);
  // Preserve refreshed auth cookies on the redirect.
  for (const cookie of from.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

/**
 * Route protection (coarse). Fine-grained authorization is enforced again in
 * every server component/action and by Row Level Security in the database.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const { response, userId, role } = await updateSession(request);

  if (PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return response;
  }

  if (!userId) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/login";
    url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }

  // Single-portal server: the other role has nothing to open here.
  if (isWrongPortal(role)) {
    const redirect = redirectTo(request, "/auth/login", response);
    const location = new URL(redirect.headers.get("location")!);
    location.searchParams.set("error", "wrong_portal");
    redirect.headers.set("location", location.toString());
    return redirect;
  }

  const home = role === "coach" ? "/coach/dashboard" : "/player/dashboard";

  if (pathname === "/") return redirectTo(request, home, response);
  if (pathname.startsWith("/coach") && role !== "coach") return redirectTo(request, home, response);
  if (pathname.startsWith("/player") && role !== "player") return redirectTo(request, home, response);

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
