"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/cn";
import { Logo } from "@/components/ui/logo";
import { Avatar } from "@/components/ui/avatar";
import { coachNav } from "./nav-config";
import { NavIcon } from "./nav-icon";
import { LanguageSwitcher } from "./language-switcher";

function NavLinks({ unread, onNavigate }: { unread: number; onNavigate?: () => void }) {
  const { t } = useI18n();
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-1" aria-label={t("nav.coachPortal")}>
      {coachNav.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        if (!item.ready) {
          return (
            <span
              key={item.href}
              aria-disabled="true"
              className="flex cursor-not-allowed items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-subtle"
            >
              <NavIcon name={item.icon} />
              <span className="flex-1">{t(item.label)}</span>
              <span className="rounded-md bg-surface px-1.5 py-0.5 text-[10px] font-medium">{t("common.soon")}</span>
            </span>
          );
        }
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
              active ? "bg-primary-soft text-primary" : "text-muted hover:bg-surface hover:text-fg",
            )}
          >
            <NavIcon name={item.icon} />
            <span className="flex-1">{t(item.label)}</span>
            {item.icon === "notifications" && unread > 0 && (
              <span className="grid min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-bg tabular">
                {unread}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function CoachShell({
  children,
  businessName,
  tagline,
  coachName,
  unread,
  signOut,
}: {
  children: ReactNode;
  businessName: string;
  tagline: string | null;
  coachName: string;
  unread: number;
  signOut: ReactNode;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [first, ...rest] = coachName.split(" ");

  const sidebar = (
    <div className="flex h-full flex-col gap-6 p-5">
      <Logo name={businessName} tagline={tagline} />
      <NavLinks unread={unread} onNavigate={() => setOpen(false)} />
      <div className="mt-auto space-y-3 border-t border-border pt-4">
        <div className="flex items-center gap-3">
          <Avatar firstName={first ?? ""} lastName={rest.join(" ")} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{coachName}</p>
            <p className="text-xs text-muted">{t("nav.coachPortal")}</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <LanguageSwitcher />
          {signOut}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh lg:flex">
      {/* Desktop sidebar (start side: right in RTL, left in LTR) */}
      <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 border-e border-border bg-card/60 backdrop-blur lg:block">
        {sidebar}
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-bg/85 px-4 py-3 backdrop-blur lg:hidden">
        <Logo name={businessName} />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t("nav.menu")}
          aria-expanded={open}
          className="grid size-10 place-items-center rounded-xl border border-border bg-surface"
        >
          <Menu className="size-5" />
        </button>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            className="absolute inset-0 bg-black/60"
            aria-label={t("common.close")}
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 start-0 w-80 max-w-[85vw] overflow-y-auto border-e border-border bg-card animate-fade-in">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("common.close")}
              className="absolute end-3 top-3 grid size-9 place-items-center rounded-xl text-muted hover:bg-surface"
            >
              <X className="size-5" />
            </button>
            {sidebar}
          </div>
        </div>
      )}

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-7xl">{children}</div>
      </main>
    </div>
  );
}
