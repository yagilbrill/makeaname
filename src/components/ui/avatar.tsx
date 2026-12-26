import { cn } from "@/lib/cn";
import { initials } from "@/lib/format";

const palette = [
  "from-emerald-500/30 to-emerald-700/30 text-emerald-300",
  "from-sky-500/30 to-sky-700/30 text-sky-300",
  "from-amber-500/30 to-amber-700/30 text-amber-300",
  "from-violet-500/30 to-violet-700/30 text-violet-300",
  "from-rose-500/30 to-rose-700/30 text-rose-300",
];

function hash(value: string) {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function Avatar({
  firstName,
  lastName,
  src,
  size = "md",
  className,
}: {
  firstName: string;
  lastName?: string | null;
  src?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const sizes = { sm: "size-8 text-xs", md: "size-10 text-sm", lg: "size-14 text-lg", xl: "size-20 text-2xl" };
  const name = `${firstName} ${lastName ?? ""}`.trim();
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name} className={cn("rounded-full object-cover", sizes[size], className)} />;
  }
  return (
    <span
      role="img"
      aria-label={name}
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-gradient-to-br font-bold ring-1 ring-white/10",
        palette[hash(name) % palette.length],
        sizes[size],
        className,
      )}
    >
      {initials(firstName, lastName)}
    </span>
  );
}
