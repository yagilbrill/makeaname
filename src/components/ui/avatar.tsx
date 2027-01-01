import { cn } from "@/lib/cn";
import { initials } from "@/lib/format";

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
        "grid shrink-0 place-items-center rounded-full bg-sky font-bold text-fg",
        sizes[size],
        className,
      )}
    >
      {initials(firstName, lastName)}
    </span>
  );
}
