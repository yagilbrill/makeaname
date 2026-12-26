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
          "inline-flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-medium text-muted transition-colors hover:bg-surface hover:text-fg",
          className,
        )}
      >
        <LogOut className="size-4 flip-rtl" aria-hidden />
        {!iconOnly && label}
      </button>
    </form>
  );
}
