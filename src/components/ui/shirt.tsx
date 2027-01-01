import { cn } from "@/lib/cn";

export const SHIRT_PATH = "M40 8 8 24l10 30 14-6v64h56V48l14 6 10-30L80 8c-6 10-34 10-40 0z";

/**
 * The signature element: a shirt whose number is a count that matters
 * (sessions left). An empty balance is an outlined shirt, so the state does
 * not depend on colour alone. `label` must say what the number means.
 */
export function Shirt({ value, label, className }: { value: number | string; label: string; className?: string }) {
  const empty = value === 0;
  return (
    <svg viewBox="4 2 112 114" role="img" aria-label={label} className={cn("block", className)}>
      <path
        d={SHIRT_PATH}
        className={empty ? "fill-bg stroke-primary" : "fill-primary stroke-primary"}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <text
        x="60"
        y="92"
        textAnchor="middle"
        direction="ltr"
        className={cn("font-display font-bold", empty ? "fill-primary" : "fill-sky")}
        fontSize={String(value).length > 2 ? 46 : 68}
      >
        {value}
      </text>
    </svg>
  );
}
