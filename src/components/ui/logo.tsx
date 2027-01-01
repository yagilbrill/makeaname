import { cn } from "@/lib/cn";
import { SHIRT_PATH } from "./shirt";

/** Brand mark: a plain club shirt that reads on claret and on white. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="4 2 112 114" className={cn("size-9 shrink-0", className)} aria-hidden>
      <path d={SHIRT_PATH} className="fill-sky stroke-primary" strokeWidth="5" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-2.5", className)}>
      <LogoMark />
      <span className="truncate font-display text-3xl font-bold leading-none" dir="auto">{name}</span>
    </span>
  );
}
