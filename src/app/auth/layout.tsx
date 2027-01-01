import type { ReactNode } from "react";
import { getI18n } from "@/i18n/server";
import { publicEnv } from "@/lib/env";
import { Logo } from "@/components/ui/logo";
import { SHIRT_PATH } from "@/components/ui/shirt";
import { LanguageSwitcher } from "@/components/layout/language-switcher";

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = await getI18n();
  const name = publicEnv.appName;
  return (
    <div className="relative flex min-h-dvh flex-col lg:grid lg:grid-cols-[1.1fr_1fr]">
      <div className="absolute end-3 top-4 z-10 text-white lg:end-8 lg:top-6 lg:text-primary"><LanguageSwitcher /></div>
      <aside className="on-claret flex items-center overflow-hidden bg-primary px-5 py-5 text-white lg:flex-col lg:justify-between lg:items-stretch lg:p-12">
        <Logo name={name} />
        {/* The product name printed on the back of a shirt. */}
        <svg viewBox="4 2 112 114" className="mx-auto hidden w-full max-w-lg lg:block" aria-hidden>
          <path d={SHIRT_PATH} className="fill-sky" />
          <text x="60" y="58" textAnchor="middle" className="fill-primary font-display font-bold" fontSize={Math.min(15, 96 / name.length)}>
            {name}
          </text>
          <text x="60" y="102" textAnchor="middle" className="fill-primary font-display font-bold" fontSize="52">10</text>
        </svg>
        <p className="hidden max-w-md text-xl font-semibold lg:block">{t("meta.description")}</p>
      </aside>

      <main className="flex flex-1 flex-col px-5 py-6 sm:px-10">
        <div className="flex flex-1 items-center justify-center py-6">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </main>
    </div>
  );
}
