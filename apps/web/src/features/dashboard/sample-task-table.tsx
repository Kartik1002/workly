import { PriorityLabel, TaskStatusBadge } from "@/components/shared/badges";
import { DueDate } from "@/components/shared/due-date";
import { AvatarStack } from "@/components/shared/user-avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatTimestampDate } from "@/lib/dates";
import type { SampleTask } from "@/types/task";

type DateColumn = "dueDate" | "createdAt";

interface SampleTaskTableProps {
  tasks: SampleTask[];
  dateColumn?: DateColumn;
  showAssignee?: boolean;
}

const DATE_LABELS: Record<DateColumn, string> = { dueDate: "Due date", createdAt: "Created" };

/** Tasks of the sample dashboards. They do not exist in the database, so they are not links. */
export function SampleTaskTable({ tasks, dateColumn = "dueDate", showAssignee = true }: SampleTaskTableProps) {
  return (
    <Table className="min-w-2xl">
      <TableHeader>
        <TableRow className="hover:bg-transparent [&>th]:h-9 [&>th]:text-xs [&>th]:text-muted-foreground [&>th:first-child]:pl-4">
          <TableHead>Task</TableHead>
          <TableHead>Project</TableHead>
          {showAssignee && <TableHead>Assignee</TableHead>}
          <TableHead>Priority</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>{DATE_LABELS[dateColumn]}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {tasks.map((task) => (
          <TableRow key={task.id} className="[&>td]:py-2.5 [&>td:first-child]:pl-4">
            <TableCell className="max-w-80">
              <span className="flex items-baseline gap-2.5">
                <span className="w-13 shrink-0 font-mono text-xs text-muted-foreground">{task.key}</span>
                <span className="truncate font-medium">{task.title}</span>
              </span>
            </TableCell>
            <TableCell className="max-w-44 truncate text-muted-foreground">{task.project.name}</TableCell>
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
