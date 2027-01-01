import type { NextConfig } from "next";

/**
 * cacheComponents is intentionally OFF: every route in this app is
 * per-user, authenticated, and the root <html lang/dir> depends on the
 * user's language cookie, so there is no useful static shell to prerender.
 * Pages render dynamically on each request (classic SSR).
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  // Two dev servers cannot share a build folder (see scripts/dev-portals.mjs).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  cacheComponents: false,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
