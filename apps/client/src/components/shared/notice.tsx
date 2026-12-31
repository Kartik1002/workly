// Message box for errors, success and hints.

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

const TONES = {
  error: "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200",
  success: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200",
  neutral: "bg-muted text-foreground",
};

/** A message inside a form or panel. Errors interrupt screen readers, the others wait their turn. */
export function Notice({ tone, className, children }: { tone: keyof typeof TONES; className?: string; children: ReactNode }) {
  return (
    <p role={tone === "error" ? "alert" : "status"} className={cn("rounded-lg border px-3 py-2 text-sm", TONES[tone], className)}>
      {children}
    </p>
  );
}
