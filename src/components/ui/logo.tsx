import { cn } from "@/lib/cn";

/** Brand mark: a stylized pitch inside a rounded badge. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("size-9", className)} aria-hidden>
      <defs>
        <linearGradient id="lm-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#22C55E" />
          <stop offset="1" stopColor="#15803D" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#lm-g)" />
      <rect x="8" y="10" width="24" height="20" rx="2.5" fill="none" stroke="#0B1220" strokeWidth="2" />
      <line x1="20" y1="10" x2="20" y2="30" stroke="#0B1220" strokeWidth="2" />
      <circle cx="20" cy="20" r="3.6" fill="none" stroke="#0B1220" strokeWidth="2" />
    </svg>
  );
}

export function Logo({ name, tagline, className }: { name: string; tagline?: string | null; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <LogoMark />
      <div className="min-w-0 leading-tight">
        <p className="truncate text-lg font-extrabold tracking-tight" dir="auto">
          {name}
        </p>
        {tagline && (
          <p className="truncate text-[11px] font-medium uppercase tracking-wider text-primary" dir="auto">
            {tagline}
          </p>
        )}
      </div>
    </div>
  );
}
