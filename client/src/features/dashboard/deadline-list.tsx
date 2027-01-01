// List of upcoming deadlines.

import { type ReportDashboard, UPCOMING_DEADLINE_DAYS } from "@workly/shared";
import { CalendarCheck, CircleCheckBig, FolderKanban } from "lucide-react";
import Link from "next/link";

import { RemainingDays } from "@/components/shared/due-date";
import { EmptyState } from "@/components/shared/states";
import { formatShortDate } from "@/lib/dates";

export function DeadlineList({ deadlines }: { deadlines: ReportDashboard["upcomingDeadlines"] }) {
  if (deadlines.length === 0) {
    return <EmptyState icon={CalendarCheck} title={`Nothing due in the next ${UPCOMING_DEADLINE_DAYS} days`} />;
  }

  return (
    <ul className="divide-y border-t">
      {deadlines.map(({ type, id, name, project, owner, dueDate }) => {
        const isProject = type === "PROJECT";
        const Icon = isProject ? FolderKanban : CircleCheckBig;
        return (
          <li key={id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
            <Icon aria-label={isProject ? "Project" : "Task"} className="size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <Link href={isProject ? `/projects/${id}` : `/tasks/${id}`} title={name} className="block truncate font-medium hover:text-primary">{name}</Link>
              <p className="truncate text-xs text-muted-foreground">
                {owner?.name ?? "Unassigned"}
                {!isProject && ` · ${project.name}`}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-xs">{formatShortDate(dueDate)}</p>
              <RemainingDays date={dueDate} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
