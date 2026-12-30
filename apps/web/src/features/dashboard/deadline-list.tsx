import { CalendarCheck, CircleCheckBig, FolderKanban } from "lucide-react";
import Link from "next/link";

import { RemainingDays } from "@/components/shared/due-date";
import { EmptyState } from "@/components/shared/states";
import { formatShortDate } from "@/lib/dates";
import type { Deadline } from "@/types/dashboard";

export function DeadlineList({ deadlines, showOwner = true }: { deadlines: Deadline[]; showOwner?: boolean }) {
  if (deadlines.length === 0) {
    return <EmptyState icon={CalendarCheck} title="Nothing due in the next 14 days" />;
  }

  return (
    <ul className="divide-y border-t">
      {deadlines.map((deadline) => {
        const isProject = deadline.kind === "PROJECT";
        const Icon = isProject ? FolderKanban : CircleCheckBig;
        return (
          <li key={deadline.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
            <Icon aria-label={isProject ? "Project" : "Task"} className="size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              {isProject ? (
                <p className="truncate font-medium">{deadline.name}</p>
              ) : (
                <Link href={`/tasks/${deadline.id}`} className="block truncate font-medium hover:text-primary">{deadline.name}</Link>
              )}
              <p className="truncate text-xs text-muted-foreground">
                {showOwner ? (deadline.owner?.name ?? "Unassigned") : deadline.projectName}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-xs">{formatShortDate(deadline.dueDate)}</p>
              <RemainingDays date={deadline.dueDate} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
