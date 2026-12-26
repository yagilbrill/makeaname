import Link from "next/link";
import type { ReactNode } from "react";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import { cn } from "@/lib/cn";

export type KpiStatus = "good" | "warning" | "danger" | "neutral";

export function KpiCard({
  label,
  value,
  icon,
  href,
  status = "neutral",
  delta,
  deltaLabel,
  footnote,
}: {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  href: string;
  status?: KpiStatus;
  /** Percent or absolute change vs previous period; sign decides the arrow. */
  delta?: { value: number; display: string; positiveIsGood?: boolean } | null;
  deltaLabel?: string;
  footnote?: ReactNode;
}) {
  const ring = {
    good: "text-primary bg-primary-soft",
    warning: "text-warning bg-warning-soft",
    danger: "text-danger bg-danger-soft",
    neutral: "text-info bg-info-soft",
  }[status];
  const dot = { good: "bg-primary", warning: "bg-warning", danger: "bg-danger", neutral: "bg-subtle" }[status];

  let deltaNode: ReactNode = null;
  if (delta) {
    const good = delta.positiveIsGood ?? true;
    const up = delta.value > 0;
    const flat = delta.value === 0;
    const positive = flat ? null : up === good;
    const Icon = flat ? Minus : up ? TrendingUp : TrendingDown;
    deltaNode = (
      <span
        className={cn(
          "inline-flex items-center gap-1 text-xs font-semibold",
          positive === null ? "text-muted" : positive ? "text-primary" : "text-danger",
        )}
      >
        <Icon className="size-3.5" aria-hidden />
        <span className="tabular" dir="ltr">{delta.display}</span>
        {deltaLabel && <span className="font-normal text-muted">{deltaLabel}</span>}
      </span>
    );
  }

  return (
    <Link
      href={href}
      className="group relative flex flex-col gap-3 overflow-hidden rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-[var(--shadow-card)] transition-all hover:-translate-y-0.5 hover:border-border-strong animate-fade-in"
    >
      <div className="flex items-center justify-between">
        <span className={cn("grid size-10 place-items-center rounded-xl", ring)}>{icon}</span>
        <span className={cn("size-2 rounded-full", dot)} aria-hidden />
      </div>
      <div>
        <p className="text-sm text-muted">{label}</p>
        <p className="mt-1 text-3xl font-extrabold tracking-tight tabular">{value}</p>
      </div>
      <div className="flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1">
        {deltaNode}
        {footnote && <span className="text-xs text-muted">{footnote}</span>}
      </div>
    </Link>
  );
}
