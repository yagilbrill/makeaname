import { cn } from "@/lib/cn";
import type { PortalRole } from "@/lib/portal";

/** Always-visible label that says whose screen this is. */
export function PortalBadge({ portal, label, className }: { portal: PortalRole; label: string; className?: string }) {
  return (
    <span
      data-testid="portal-badge"
      data-portal={portal}
      className={cn("w-fit shrink-0 whitespace-nowrap rounded-lg bg-sky px-2.5 py-1 text-sm font-bold text-fg", className)}
    >
      {label}
    </span>
  );
}
