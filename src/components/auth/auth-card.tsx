import type { ReactNode } from "react";

export function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div>
      <h1 className="font-display text-6xl font-bold leading-none">{title}</h1>
      {subtitle && <p className="mt-2 text-lg text-muted">{subtitle}</p>}
      <div className="mt-7">{children}</div>
      {footer && <div className="mt-8 text-center text-sm text-muted">{footer}</div>}
    </div>
  );
}
