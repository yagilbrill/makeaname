import type { ReactNode } from "react";
import { getI18n } from "@/i18n/server";
import { publicEnv } from "@/lib/env";
import { Logo } from "@/components/ui/logo";
import { LanguageSwitcher } from "@/components/layout/language-switcher";

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = await getI18n();
  return (
    <div className="relative grid min-h-dvh lg:grid-cols-2">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden border-e border-border lg:block">
        <div className="absolute inset-0 bg-gradient-to-br from-[#0f2a1c] via-bg to-bg" />
        <PitchLines />
        <div className="relative flex h-full flex-col justify-between p-12">
          <Logo name={publicEnv.appName} tagline={t("meta.tagline")} />
          <div className="max-w-md space-y-4">
            <p className="text-4xl font-extrabold leading-tight tracking-tight">{t("meta.tagline")}</p>
            <p className="text-lg text-muted">{t("meta.description")}</p>
          </div>
          <p className="text-xs text-subtle">© {new Date().getFullYear()} {publicEnv.appName}</p>
        </div>
      </aside>

      <main className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Logo name={publicEnv.appName} className="lg:invisible" />
          <LanguageSwitcher />
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </main>
    </div>
  );
}

/** Decorative top-down pitch drawn in SVG (no external imagery needed). */
function PitchLines() {
  return (
    <svg viewBox="0 0 600 900" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full opacity-[0.18]" aria-hidden>
      <g fill="none" stroke="#22C55E" strokeWidth="2">
        <rect x="40" y="40" width="520" height="820" rx="6" />
        <line x1="40" y1="450" x2="560" y2="450" />
        <circle cx="300" cy="450" r="80" />
        <circle cx="300" cy="450" r="4" fill="#22C55E" />
        <rect x="160" y="40" width="280" height="130" />
        <rect x="230" y="40" width="140" height="50" />
        <rect x="160" y="730" width="280" height="130" />
        <rect x="230" y="810" width="140" height="50" />
        <path d="M240 170 A70 70 0 0 0 360 170" />
        <path d="M240 730 A70 70 0 0 1 360 730" />
      </g>
    </svg>
  );
}
