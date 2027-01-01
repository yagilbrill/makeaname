import {
  BarChart3, Bell, BookOpen, CalendarDays, ClipboardList, CreditCard, Home, LayoutDashboard,
  Package, Settings, Target, User, Users,
} from "lucide-react";
import type { NavIcon as NavIconName } from "./nav-config";

const icons = {
  dashboard: LayoutDashboard,
  players: Users,
  calendar: CalendarDays,
  packages: Package,
  payments: CreditCard,
  content: BookOpen,
  programs: Target,
  notifications: Bell,
  waiting: ClipboardList,
  analytics: BarChart3,
  settings: Settings,
  home: Home,
  profile: User,
} satisfies Record<NavIconName, unknown>;

export function NavIcon({ name, className }: { name: NavIconName; className?: string }) {
  const Icon = icons[name];
  return <Icon className={className ?? "size-5"} aria-hidden />;
}
