import type { TranslationKey } from "@/i18n/translate";

export type NavIcon =
  | "dashboard" | "players" | "calendar" | "packages" | "payments" | "content" | "programs"
  | "notifications" | "waiting" | "analytics" | "settings" | "home" | "profile";

export interface NavItem {
  href: string;
  label: TranslationKey;
  icon: NavIcon;
  /** false = scheduled for a later roadmap phase; shown disabled, never a dead link. */
  ready: boolean;
}

export const coachNav: NavItem[] = [
  { href: "/coach/dashboard", label: "nav.dashboard", icon: "dashboard", ready: true },
  { href: "/coach/players", label: "nav.players", icon: "players", ready: true },
  { href: "/coach/calendar", label: "nav.calendar", icon: "calendar", ready: false },
  { href: "/coach/packages", label: "nav.packages", icon: "packages", ready: false },
  { href: "/coach/payments", label: "nav.payments", icon: "payments", ready: false },
  { href: "/coach/programs", label: "nav.programs", icon: "programs", ready: false },
  { href: "/coach/content", label: "nav.content", icon: "content", ready: false },
  { href: "/coach/waiting-list", label: "nav.waitingList", icon: "waiting", ready: false },
  { href: "/coach/analytics", label: "nav.analytics", icon: "analytics", ready: false },
  { href: "/coach/notifications", label: "nav.notifications", icon: "notifications", ready: true },
  { href: "/coach/settings", label: "nav.settings", icon: "settings", ready: true },
];

export const playerNav: NavItem[] = [
  { href: "/player/dashboard", label: "nav.home", icon: "home", ready: true },
  { href: "/player/calendar", label: "nav.myCalendar", icon: "calendar", ready: false },
  { href: "/player/program", label: "nav.myProgram", icon: "programs", ready: false },
  { href: "/player/content", label: "nav.learning", icon: "content", ready: false },
  { href: "/player/profile", label: "nav.myProfile", icon: "profile", ready: true },
];
