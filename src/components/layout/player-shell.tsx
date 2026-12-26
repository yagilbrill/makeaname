"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Bell } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/cn";
import { Logo } from "@/components/ui/logo";
import { playerNav } from "./nav-config";
import { NavIcon } from "./nav-icon";
import { LanguageSwitcher } from "./language-switcher";

export function PlayerShell({
  children,
  businessName,
  tagline,
  unread,
  signOut,
}: {
  children: ReactNode;
  businessName: string;
  tagline: string | null;
  unread: number;
  signOut: ReactNode;
}) {
  const { t } = useI18n();
  const pathname = usePathname();

  return (
    <div className="min-h-dvh pb-24 md:pb-10">
      <header className="sticky top-0 z-30 border-b border-border bg-bg/85 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <Logo name={businessName} tagline={tagline} className="min-w-0" />

          {/* Desktop navigation — same items as the mobile bottom bar */}
          <nav className="hidden items-center gap-1 md:flex" aria-label={t("nav.playerPortal")}>
            {playerNav.map((item) =>
              item.ready ? (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={pathname.startsWith(item.href) ? "page" : undefined}
                  className={cn(
                    "rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                    pathname.startsWith(item.href) ? "bg-primary-soft text-primary" : "text-muted hover:text-fg",
                  )}
                >
                  {t(item.label)}
                </Link>
              ) : (
                <span key={item.href} aria-disabled="true" className="cursor-not-allowed px-3 py-2 text-sm text-subtle">
                  {t(item.label)}
                </span>
              ),
            )}
          </nav>

          <div className="flex items-center gap-2">
            <LanguageSwitcher compact />
            <Link
              href="/player/notifications"
              aria-label={t("nav.notifications")}
              className="relative grid size-9 place-items-center rounded-xl border border-border bg-surface/60 text-muted hover:text-fg"
            >
              <Bell className="size-4" />
              {unread > 0 && (
                <span className="absolute -end-1 -top-1 grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-bg tabular">
                  {unread}
                </span>
              )}
            </Link>
            <div className="hidden md:block">{signOut}</div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-5 md:py-8">{children}</main>

      {/* Mobile bottom navigation */}
      <nav
        aria-label={t("nav.playerPortal")}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="grid grid-cols-5">
          {playerNav.map((item) => {
            const active = pathname.startsWith(item.href);
            const content = (
              <>
                <NavIcon name={item.icon} className="size-5" />
                <span className="text-[11px] font-medium">{t(item.label)}</span>
              </>
            );
            return (
              <li key={item.href}>
                {item.ready ? (
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex flex-col items-center gap-1 py-2.5 transition-colors",
                      active ? "text-primary" : "text-muted",
                    )}
                  >
                    {content}
                  </Link>
                ) : (
                  <span aria-disabled="true" className="flex flex-col items-center gap-1 py-2.5 text-subtle/70">
                    {content}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
