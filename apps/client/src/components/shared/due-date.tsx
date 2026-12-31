// Dates with a hint when they are close or have passed.

import { CalendarDays } from "lucide-react";

import { daysUntil, formatDate, formatRemainingDays, formatShortDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { DateString } from "@/types/common";

function getUrgencyClass(date: DateString, isCompleted: boolean): string {
  if (isCompleted) return "text-muted-foreground";
  const days = daysUntil(date);
  if (days < 0) return "font-medium text-red-700";
  return days <= 1 ? "font-medium text-amber-800" : "text-muted-foreground";
}

export function DueDate({ date, isCompleted = false }: { date: DateString | null; isCompleted?: boolean }) {
  if (!date) return <span className="text-xs text-muted-foreground">No due date</span>;

  return (
    <time
      dateTime={date}
      title={isCompleted ? formatDate(date) : `${formatDate(date)}, ${formatRemainingDays(date).toLowerCase()}`}
      className={cn("inline-flex items-center gap-1 align-middle text-xs whitespace-nowrap", getUrgencyClass(date, isCompleted))}
    >
      <CalendarDays aria-hidden className="size-3.5" />
      {formatShortDate(date)}
      {!isCompleted && daysUntil(date) < 0 && <span>(overdue)</span>}
    </time>
  );
}

export function RemainingDays({ date }: { date: DateString }) {
  return <span className={cn("text-xs whitespace-nowrap", getUrgencyClass(date, false))}>{formatRemainingDays(date)}</span>;
}
