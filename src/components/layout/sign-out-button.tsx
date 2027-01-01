import { LogOut } from "lucide-react";
import { cn } from "@/lib/cn";

/** Plain POST form: works without JavaScript and is CSRF-safe (same-site cookie + POST). */
export function SignOutButton({ label, className, iconOnly }: { label: string; className?: string; iconOnly?: boolean }) {
  return (
    <form action="/auth/signout" method="post">
      <button
        type="submit"
        aria-label={label}
        className={cn(
          "inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-lg px-3 font-semibold transition-colors hover:bg-white/10",
          className,
        )}
      >
        <LogOut className="size-4 flip-rtl" aria-hidden />
        {!iconOnly && label}
      </button>
    </form>
  );
}
