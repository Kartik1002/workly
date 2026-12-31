// Building blocks of every page: the title row and the bordered panel.

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

interface PanelProps {
  title?: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** A bordered surface. Its content decides its own padding, so tables can reach the edges. */
export function Panel({ title, description, action, className, children }: PanelProps) {
  return (
    <section className={cn("min-w-0 overflow-hidden rounded-xl border bg-card shadow-xs", className)}>
      {title && (
        <header className="flex items-start justify-between gap-3 px-4 pt-4 pb-3">
          <div>
            <h2 className="text-sm font-semibold">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
