"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { Bell, Menu, X } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/cn";
import { Logo } from "@/components/ui/logo";
import { coachNav, type NavItem } from "./nav-config";
import { NavIcon } from "./nav-icon";
import { PortalBadge } from "./portal-badge";
import { LanguageSwitcher } from "./language-switcher";

const MAX_BAR_ITEMS = 7;
const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

function Unread({ count, className }: { count: number; className?: string }) {
  if (count === 0) return null;
  return (
    <span className={cn("grid min-w-5 place-items-center rounded-full bg-sky px-1 text-xs font-bold leading-5 text-fg tabular", className)}>
      {count}
    </span>
  );
}

export function CoachShell({
  children,
  businessName,
  coachName,
  unread,
  signOut,
}: {
  children: ReactNode;
  businessName: string;
  coachName: string;
  unread: number;
  signOut: ReactNode;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const menu = useRef<HTMLDialogElement>(null);
  useEffect(() => menu.current?.close(), [pathname]);

  const bar = coachNav.filter((i) => i.ready && i.icon !== "notifications" && i.icon !== "settings").slice(0, MAX_BAR_ITEMS);
  const bottom = ["dashboard", "players", "calendar", "payments"]
    .map((icon) => coachNav.find((i) => i.icon === icon && i.ready))
    .filter((i): i is NavItem => Boolean(i));
  const openMenu = () => menu.current?.showModal();

  return (
    <div className="min-h-dvh pb-20 md:pb-0">
      <header className="on-claret sticky top-0 z-30 bg-primary text-white">
        <div className="mx-auto flex h-16 max-w-[88rem] items-center gap-4 px-4 sm:px-6 lg:h-20 lg:px-10">
          <Link href="/coach/dashboard" className="min-w-0"><Logo name={businessName} /></Link>
          <PortalBadge portal="coach" label={t("nav.coachScreen")} />
          <nav className="hidden items-center gap-5 ps-3 xl:flex" aria-label={t("nav.coachPortal")}>
            {bar.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "whitespace-nowrap border-b-3 py-1.5 font-semibold transition-colors",
                    active ? "border-sky" : "border-transparent hover:border-white/50",
                  )}
                >
                  {t(item.label)}
                </Link>
              );
            })}
          </nav>
          <div className="ms-auto flex items-center gap-1">
            <Link
              href="/coach/notifications"
              aria-label={t("nav.notifications")}
              className="relative grid size-11 place-items-center rounded-lg hover:bg-white/10"
            >
              <Bell className="size-5" aria-hidden />
              <Unread count={unread} className="absolute end-0 top-0" />
            </Link>
            <button type="button" onClick={openMenu} aria-label={t("nav.menu")} className="hidden size-11 md:grid place-items-center rounded-lg hover:bg-white/10">
              <Menu className="size-6" aria-hidden />
            </button>
          </div>
        </div>
      </header>

      <dialog
        ref={menu}
        aria-label={t("nav.menu")}
        onClick={(e) => e.target === e.currentTarget && menu.current?.close()}
        className="on-claret m-0 ms-auto h-dvh max-h-none w-80 max-w-[88vw] bg-primary text-white backdrop:bg-fg/60"
      >
        <div className="flex min-h-full flex-col p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="truncate text-lg font-bold">{coachName}</p>
            <button type="button" onClick={() => menu.current?.close()} aria-label={t("common.close")} className="grid size-11 place-items-center rounded-lg hover:bg-white/10">
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <nav className="mt-4 flex flex-col" aria-label={t("nav.menu")}>
            {coachNav.map((item) =>
              item.ready ? (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive(pathname, item.href) ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-3 font-semibold",
                    isActive(pathname, item.href) ? "bg-sky text-fg" : "hover:bg-white/10",
                  )}
                >
                  <NavIcon name={item.icon} />
                  <span className="flex-1">{t(item.label)}</span>
                  {item.icon === "notifications" && <Unread count={unread} />}
                </Link>
              ) : (
                <span key={item.href} aria-disabled="true" className="flex cursor-not-allowed items-center gap-3 px-3 py-3 text-white/65">
                  <NavIcon name={item.icon} />
                  <span className="flex-1">{t(item.label)}</span>
                  <span className="text-sm">{t("common.soon")}</span>
                </span>
              ),
            )}
          </nav>
          <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/25 pt-4">
            <LanguageSwitcher />
            {signOut}
          </div>
        </div>
      </dialog>

      <main className="overflow-x-clip px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-[83rem]">{children}</div>
      </main>

      <nav
        aria-label={t("nav.coachPortal")}
        className="on-claret fixed inset-x-0 bottom-0 z-20 flex bg-primary pb-[env(safe-area-inset-bottom)] text-white md:hidden"
      >
        {bottom.map((item) => {
          const active = isActive(pathname, item.href);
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
        <button type="button" onClick={openMenu} className="flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-semibold">
          <Menu className="size-5" aria-hidden />
          {t("nav.menu")}
        </button>
      </nav>
    </div>
  );
}
