// Shows delivery and forecast dates in the same way everywhere.

import { CLOSED_PROJECT_STATUSES, type Project } from "@workly/shared";

import { DueDate } from "@/components/shared/due-date";
import { daysBetween, formatShortDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

const closed: readonly string[] = CLOSED_PROJECT_STATUSES;

/** Closed and archived projects are never overdue. */
export function isFinished({ status, isArchived }: Pick<Project, "status" | "isArchived">): boolean {
  return isArchived || closed.includes(status);
}

export function Forecast({ project: { forecastDate, endDate } }: { project: Pick<Project, "forecastDate" | "endDate"> }) {
  if (!forecastDate) return null;
  const days = daysBetween(endDate, forecastDate);
  return (
    <p className={cn("text-xs whitespace-nowrap", days > 0 ? "font-medium text-amber-800" : "text-muted-foreground")}>
      Forecast {formatShortDate(forecastDate)}, {Math.abs(days)} {Math.abs(days) === 1 ? "day" : "days"} {days > 0 ? "late" : "early"}
    </p>
  );
}

export function DeliveryDate({ project }: { project: Project }) {
  return (
    <div className="space-y-0.5">
      <DueDate date={project.endDate} isCompleted={isFinished(project)} />
      <Forecast project={project} />
    </div>
  );
}
