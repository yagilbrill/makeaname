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
import { PortalBadge } from "./portal-badge";
import { LanguageSwitcher } from "./language-switcher";

export function PlayerShell({
  children,
  businessName,
  unread,
  signOut,
}: {
  children: ReactNode;
  businessName: string;
  unread: number;
  signOut: ReactNode;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const items = playerNav.filter((item) => item.ready);

  return (
    <div className="min-h-dvh pb-20 lg:pb-0">
      <header className="on-claret sticky top-0 z-30 bg-primary text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 lg:h-20">
          <Link href="/player/dashboard" className="min-w-0"><Logo name={businessName} /></Link>
          <PortalBadge portal="player" label={t("nav.playerScreen")} />
          <nav className="hidden items-center gap-5 ps-3 lg:flex" aria-label={t("nav.playerPortal")}>
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={pathname.startsWith(item.href) ? "page" : undefined}
                className={cn(
                  "whitespace-nowrap border-b-3 py-1.5 font-semibold",
                  pathname.startsWith(item.href) ? "border-sky" : "border-transparent hover:border-white/50",
                )}
              >
                {t(item.label)}
              </Link>
            ))}
          </nav>
          <div className="ms-auto flex items-center">
            <LanguageSwitcher compact />
            <Link
              href="/player/notifications"
              aria-label={t("nav.notifications")}
              className="relative grid size-11 place-items-center rounded-lg hover:bg-white/10"
            >
              <Bell className="size-5" aria-hidden />
              {unread > 0 && (
                <span className="absolute end-0 top-0 grid min-w-5 place-items-center rounded-full bg-sky px-1 text-xs font-bold leading-5 text-fg tabular">
                  {unread}
                </span>
              )}
            </Link>
            <div className="hidden lg:block">{signOut}</div>
          </div>
        </div>
      </header>

      <main className="overflow-x-clip px-4 py-6 md:py-8">
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>

      <nav
        aria-label={t("nav.playerPortal")}
        className="on-claret fixed inset-x-0 bottom-0 z-20 flex bg-primary pb-[env(safe-area-inset-bottom)] text-white lg:hidden"
      >
        {items.map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn("flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-semibold", active && "text-sky")}
            >
              <NavIcon name={item.icon} />
              {t(item.label)}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
