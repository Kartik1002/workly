// One number with its label on a dashboard.

import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

interface StatTileProps {
  label: string;
  value: number | string;
  icon: LucideIcon;
  /** What the number includes, when the label alone could mislead. */
  hint?: string;
  /** Draws attention when the number needs action. */
  isAlert?: boolean;
}

export function StatTile({ label, value, icon: Icon, hint, isAlert = false }: StatTileProps) {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-xs">
      <p className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
        {label}
        <Icon aria-hidden className={cn("size-4 shrink-0", isAlert && "text-red-700")} />
      </p>
      <p className={cn("mt-2 text-2xl font-semibold tracking-tight", isAlert && "text-red-700")}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
