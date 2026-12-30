import Link from "next/link";

import { PriorityLabel, TaskStatusBadge } from "@/components/shared/badges";
import { DueDate } from "@/components/shared/due-date";
import { SortableHead } from "@/components/shared/sortable-head";
import { AvatarStack } from "@/components/shared/user-avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatTimestampDate } from "@/lib/dates";
import type { SortDirection } from "@/types/common";
import type { Task, TaskSortField } from "@/types/task";

export interface TaskSort {
  by: TaskSortField;
  direction: SortDirection;
}

type DateColumn = "dueDate" | "createdAt";

interface TaskTableProps {
  tasks: Task[];
  dateColumn?: DateColumn;
  showProject?: boolean;
  showAssignee?: boolean;
  /** Leave out for a table that cannot be sorted. */
  sort?: TaskSort;
  onSortChange?: (sort: TaskSort) => void;
}

const DATE_LABELS: Record<DateColumn, string> = { dueDate: "Due date", createdAt: "Created" };

export function TaskTable({ tasks, dateColumn = "dueDate", showProject = true, showAssignee = true, sort, onSortChange }: TaskTableProps) {
  const sorting = { sort, onSortChange };

  return (
    <Table className="min-w-2xl">
      <TableHeader>
        <TableRow className="hover:bg-transparent [&>th]:h-9 [&>th]:text-xs [&>th]:text-muted-foreground [&>th:first-child]:pl-4">
          <SortableHead field="title" label="Task" {...sorting} />
          {showProject && <SortableHead field="project" label="Project" {...sorting} />}
          {showAssignee && <TableHead>Assignee</TableHead>}
          <SortableHead field="priority" label="Priority" {...sorting} />
          <SortableHead field="status" label="Status" {...sorting} />
          <SortableHead field={dateColumn} label={DATE_LABELS[dateColumn]} {...sorting} />
        </TableRow>
      </TableHeader>
      <TableBody>
        {tasks.map((task) => (
          <TableRow key={task.id} className="[&>td]:py-2.5 [&>td:first-child]:pl-4">
            <TableCell className="max-w-80">
              <Link
                href={`/tasks/${task.id}`}
                className="group/link flex items-baseline gap-2.5 rounded focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span className="w-13 shrink-0 font-mono text-xs text-muted-foreground">{task.key}</span>
                <span className="truncate font-medium group-hover/link:text-primary">{task.title}</span>
              </Link>
            </TableCell>
            {showProject && <TableCell className="max-w-44 truncate text-muted-foreground">{task.project.name}</TableCell>}
            {showAssignee && (
              <TableCell>
                <AvatarStack users={task.assignees} />
              </TableCell>
            )}
            <TableCell>
              <PriorityLabel priority={task.priority} />
            </TableCell>
            <TableCell>
              <TaskStatusBadge status={task.status} />
            </TableCell>
            <TableCell>
              {dateColumn === "dueDate" ? (
                <DueDate date={task.dueDate} isCompleted={task.status === "COMPLETED"} />
              ) : (
                <span className="text-xs text-muted-foreground">{formatTimestampDate(task.createdAt)}</span>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
