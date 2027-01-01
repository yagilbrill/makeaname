import { cn } from "@/lib/cn";

export interface Column { key: string; label: string; value: number; cap: string; detail: string }

/** One series over time. Every column has its value on top; hover, focus or tap shows the exact figure. */
export function Columns({ title, columns }: { title: string; columns: Column[] }) {
  const max = Math.max(...columns.map((c) => c.value), 1);
  return (
    <ul aria-label={title} className="mb-8 flex">
      {columns.map((c, i) => (
        <li
          key={c.key}
          tabIndex={0}
          aria-label={`${c.label}: ${c.detail}`}
          className="group relative flex h-52 flex-1 flex-col items-center justify-end rounded-t-lg border-b border-border-strong hover:bg-surface focus-visible:bg-surface"
        >
          <span aria-hidden className="mb-1 text-xs font-semibold sm:text-sm"><bdi>{c.cap}</bdi></span>
          <span aria-hidden className="w-6 max-w-[70%] rounded-t-[4px] bg-primary group-hover:bg-primary-strong" style={{ height: `${(c.value / max) * 78}%` }} />
          <span aria-hidden className="absolute -bottom-7 text-xs sm:text-sm">{c.label}</span>
          <span
            aria-hidden
            className={cn(
              "pointer-events-none absolute top-0 z-10 hidden whitespace-nowrap rounded-lg bg-fg px-3 py-1.5 text-sm font-semibold text-white group-hover:block group-focus:block",
              i < columns.length / 3 ? "start-0" : i >= (columns.length * 2) / 3 ? "end-0" : "",
            )}
          >
            {c.detail}
          </span>
        </li>
      ))}
    </ul>
  );
}
