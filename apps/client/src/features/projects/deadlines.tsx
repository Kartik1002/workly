// Upcoming deadlines of a project, and every change of a deadline.

"use client";

import type { DeadlineChange, ProjectDeadline } from "@workly/shared";
import { CalendarCheck, CalendarClock, CircleCheckBig, Flag, FolderKanban, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { RemainingDays } from "@/components/shared/due-date";
import { Panel } from "@/components/shared/page";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDeadlineChanges, useProjectDeadlines } from "@/hooks/use-projects";
import { formatDate, formatDateTime, formatShortDate, formatTimestampDate } from "@/lib/dates";

const TARGETS: Record<ProjectDeadline["type"], { label: string; icon: LucideIcon }> = {
  PROJECT: { label: "Project delivery", icon: FolderKanban },
  MILESTONE: { label: "Milestone", icon: Flag },
  TASK: { label: "Task", icon: CircleCheckBig },
};

export function UpcomingDeadlines({ projectId }: { projectId: string }) {
  const { data, error, refetch } = useProjectDeadlines(projectId);
  return (
    <Panel title="Upcoming deadlines" description="Unfinished work, overdue first">
      {!data ? (
        error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows />
      ) : data.length === 0 ? (
        <EmptyState icon={CalendarCheck} title="Nothing is due" />
      ) : (
        <ul className="divide-y border-t">
          {data.map(({ type, id, name, owner, dueDate }) => {
            const { label, icon: Icon } = TARGETS[type];
            return (
              <li key={id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  {type === "TASK" ? <Link href={`/tasks/${id}`} className="block truncate font-medium hover:text-primary">{name}</Link> : <p className="truncate font-medium">{name}</p>}
                  <p className="truncate text-xs text-muted-foreground">{label}, {owner?.name ?? "nobody assigned"}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-xs">{formatShortDate(dueDate)}</p>
                  <RemainingDays date={dueDate} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function ChangeKind({ kind, target }: DeadlineChange) {
  return <p className="text-xs text-muted-foreground">{kind === "FORECAST" ? "Forecast" : TARGETS[target.type].label}</p>;
}

/** Every date the project, its milestones and its tasks have had. */
export function DeadlineHistory({ projectId }: { projectId: string }) {
  const [page, setPage] = useState(1);
  const { data, error, refetch } = useDeadlineChanges(projectId, page);
  return (
    <Panel title="Deadline history" description="Original dates and every change since, newest first">
      {!data ? (
        error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows />
      ) : data.total === 0 ? (
        <EmptyState icon={CalendarClock} title="No dates recorded" />
      ) : (
        <>
          <Table className="min-w-3xl">
            <TableHeader>
              <TableRow className="hover:bg-transparent [&>th]:h-9 [&>th]:text-xs [&>th]:text-muted-foreground [&>th:first-child]:pl-4">
                <TableHead>Deadline of</TableHead>
                <TableHead>Previous</TableHead>
                <TableHead>New</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Changed by</TableHead>
                <TableHead>Changed</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((change) => (
                <TableRow key={change.id} className="align-top [&>td:first-child]:pl-4">
                  <TableCell className="max-w-64">
                    <p className="truncate font-medium" title={change.target.name}>{change.target.name}</p>
                    <ChangeKind {...change} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">{change.previousDate ? formatDate(change.previousDate) : "None"}</TableCell>
                  <TableCell>{change.newDate ? formatDate(change.newDate) : "Removed"}</TableCell>
                  <TableCell className="max-w-72 whitespace-normal">
                    {change.reason ?? <span className="text-muted-foreground">{change.previousDate ? "None given" : change.kind === "FORECAST" ? "First forecast" : "Original date"}</span>}
                  </TableCell>
                  <TableCell>{change.changedBy.name}</TableCell>
                  <TableCell className="text-muted-foreground"><time dateTime={change.changedAt} title={formatDateTime(change.changedAt)}>{formatTimestampDate(change.changedAt)}</time></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {data.total > data.pageSize && <Pagination page={page} pageSize={data.pageSize} total={data.total} onPageChange={setPage} />}
        </>
      )}
    </Panel>
  );
}
