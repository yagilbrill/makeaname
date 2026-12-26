import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries/he";
import type { Locale } from "@/i18n/config";
import { formatRelative } from "@/lib/format";
import { renderNotification } from "@/lib/notifications/render";
import { cn } from "@/lib/cn";
import { EmptyState } from "@/components/ui/empty-state";
import { coachNav, playerNav } from "@/components/layout/nav-config";
import { markAllNotificationsRead, markNotificationRead } from "@/app/actions/notifications";

interface Row {
  id: string;
  type: string;
  title: string;
  message: string;
  action_url: string | null;
  data: unknown;
  read_at: string | null;
  created_at: string;
}

const READY_ROUTES = [...coachNav, ...playerNav].filter((item) => item.ready).map((item) => item.href);

/** Only internal links to screens that exist are followed from notifications. */
function safeHref(url: string | null) {
  if (!url || !url.startsWith("/") || url.startsWith("//")) return null;
  return READY_ROUTES.some((route) => url === route || url.startsWith(`${route}/`) || url.startsWith(`${route}?`))
    ? url
    : null;
}

export function NotificationList({
  rows,
  dict,
  locale,
  compact = false,
  showMarkAll = true,
}: {
  rows: Row[];
  dict: Dictionary;
  locale: Locale;
  compact?: boolean;
  showMarkAll?: boolean;
}) {
  if (rows.length === 0) {
    return <EmptyState icon={<Bell className="size-5" />} title={dict.notifications.empty} />;
  }
  const hasUnread = rows.some((r) => !r.read_at);
  return (
    <div>
      {showMarkAll && hasUnread && (
        <form action={markAllNotificationsRead} className="mb-3 flex justify-end">
          <button type="submit" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
            <CheckCheck className="size-4" aria-hidden />
            {dict.notifications.markAllRead}
          </button>
        </form>
      )}
      <ul className="divide-y divide-border">
        {rows.map((row) => {
          const { title, message } = renderNotification(row, dict, locale);
          const href = safeHref(row.action_url);
          return (
            <li key={row.id} className={cn("flex items-start gap-3 py-3.5", compact && "py-2.5")}>
              <span
                className={cn("mt-1.5 size-2 shrink-0 rounded-full", row.read_at ? "bg-transparent" : "bg-primary")}
                aria-label={row.read_at ? undefined : dict.notifications.unread}
              />
              <div className="min-w-0 flex-1">
                <p className={cn("text-sm", row.read_at ? "text-muted" : "font-semibold text-fg")}>{title}</p>
                <p className="mt-0.5 text-sm text-muted">{message}</p>
                <p className="mt-1 text-xs text-subtle">{formatRelative(row.created_at, locale)}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {href && (
                  <Link href={href} className="text-xs font-medium text-primary hover:underline">
                    {dict.notifications.open}
                  </Link>
                )}
                {!row.read_at && !compact && (
                  <form action={markNotificationRead.bind(null, row.id)}>
                    <button type="submit" className="text-xs text-muted hover:text-fg">
                      {dict.notifications.markRead}
                    </button>
                  </form>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
