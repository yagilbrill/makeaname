import { cn } from "@/lib/cn";

export function ProgressBar({
  value,
  tone = "primary",
  className,
  label,
}: {
  value: number;
  tone?: "primary" | "warning" | "danger";
  className?: string;
  label?: string;
}) {
  const color = { primary: "bg-primary", warning: "bg-warning", danger: "bg-danger" }[tone];
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      aria-label={label}
      className={cn("h-2 w-full overflow-hidden rounded-full bg-surface-2", className)}
    >
      <div className={cn("h-full rounded-full transition-[width] duration-500", color)} style={{ width: `${clamped}%` }} />
    </div>
  );
}
