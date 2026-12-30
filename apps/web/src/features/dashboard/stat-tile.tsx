import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

interface StatTileProps {
  label: string;
  value: number | string;
  icon: LucideIcon;
  /** Draws attention when the number needs action. */
  isAlert?: boolean;
}

export function StatTile({ label, value, icon: Icon, isAlert = false }: StatTileProps) {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-xs">
      <div className="flex items-center justify-between gap-2 text-muted-foreground">
        <p className="text-xs font-medium">{label}</p>
        <Icon aria-hidden className={cn("size-4", isAlert && "text-red-700")} />
      </div>
      <p className={cn("mt-2 text-2xl font-semibold tracking-tight", isAlert && "text-red-700")}>{value}</p>
    </div>
  );
}
