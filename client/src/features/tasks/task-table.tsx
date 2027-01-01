// Tasks as a table that can be sorted.

import type { Task } from "@workly/shared";
import Link from "next/link";

import { PriorityLabel, TaskStatusBadge } from "@/components/shared/badges";
import { DueDate } from "@/components/shared/due-date";
import { SortableHead } from "@/components/shared/sortable-head";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useMoveTask } from "@/hooks/use-tasks";
import { formatTimestampDate } from "@/lib/dates";
import { isClosedTask } from "@/lib/task-meta";
import type { TaskSort } from "@/types/task";

import { BlockedMark } from "./blocked-mark";
import { TaskActionsMenu } from "./task-actions";

interface TaskTableProps {
  tasks: Task[];
  showProject: boolean;
  sort: TaskSort;
  onSortChange: (sort: TaskSort) => void;
}

export function TaskTable({ tasks, showProject, ...sorting }: TaskTableProps) {
  const moveTask = useMoveTask();

  return (
    <Table className="min-w-5xl">
      <TableHeader>
        <TableRow className="hover:bg-transparent [&>th]:h-9 [&>th]:text-xs [&>th]:text-muted-foreground [&>th:first-child]:pl-4">
          <SortableHead field="title" label="Task" {...sorting} />
          {showProject && <SortableHead field="project" label="Project" {...sorting} />}
          <TableHead>Assignee</TableHead>
          <SortableHead field="priority" label="Priority" {...sorting} />
          <SortableHead field="status" label="Status" {...sorting} />
          <SortableHead field="dueDate" label="Due date" {...sorting} />
          <SortableHead field="createdAt" label="Created" {...sorting} />
          <TableHead><span className="sr-only">Actions</span></TableHead>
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
                <span className="w-14 shrink-0 font-mono text-xs text-muted-foreground">{task.key}</span>
                <span className="truncate font-medium group-hover/link:text-primary" title={task.title}>{task.title}</span>
                <BlockedMark task={task} />
              </Link>
            </TableCell>
            {showProject && <TableCell className="max-w-44 truncate text-muted-foreground">{task.project.name}</TableCell>}
            <TableCell className="max-w-44">
              {task.assignee ? (
                <span className="flex items-center gap-2">
                  <UserAvatar user={task.assignee} size="sm" />
                  <span className="truncate">{task.assignee.name}</span>
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">Unassigned</span>
              )}
            </TableCell>
            <TableCell><PriorityLabel priority={task.priority} /></TableCell>
            <TableCell><TaskStatusBadge status={task.status} /></TableCell>
            <TableCell><DueDate date={task.dueDate} isCompleted={isClosedTask(task.status)} /></TableCell>
            <TableCell className="text-xs text-muted-foreground">{formatTimestampDate(task.createdAt)}</TableCell>
            <TableCell className="text-right">
              <TaskActionsMenu task={task} onMove={(status) => moveTask.mutate({ id: task.id, status })} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
