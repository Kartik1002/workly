// Workload of an employee and their tasks by status.

"use client";

import { DUE_SOON_DAYS, type UserWork } from "@workly/shared";
import { CalendarClock, CircleCheckBig, Clock, FolderKanban, Gauge, ListTodo } from "lucide-react";
import Link from "next/link";

import { PriorityLabel, TaskStatusBadge } from "@/components/shared/badges";
import { DueDate } from "@/components/shared/due-date";
import { Panel } from "@/components/shared/page";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { StatTile } from "@/features/dashboard/stat-tile";
import { useEmployeeWork } from "@/hooks/use-employees";
import { isClosedTask, TASK_STATUS_META } from "@/lib/task-meta";

function TaskGroup({ status, total, tasks }: UserWork["tasksByStatus"][number]) {
  return (
    <section aria-label={TASK_STATUS_META[status].label} className="border-t">
      <h3 className="flex items-center gap-2 bg-muted/40 px-4 py-2">
        <TaskStatusBadge status={status} />
        <span className="text-xs text-muted-foreground tabular-nums">{total}</span>
      </h3>
      <ul className="divide-y">
        {tasks.map((task) => (
          <li key={task.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-sm">
            <span className="w-14 shrink-0 font-mono text-xs text-muted-foreground">{task.key}</span>
            <span className="min-w-48 flex-1">
              <Link href={`/tasks/${task.id}`} className="font-medium hover:text-primary">{task.title}</Link>
              <span className="block text-xs text-muted-foreground">
                <Link href={`/projects/${task.project.id}`} className="hover:text-primary hover:underline">{task.project.name}</Link>
                {task.isCollaborator && ", as a collaborator"}
              </span>
            </span>
            <PriorityLabel priority={task.priority} />
            <span className="w-32"><DueDate date={task.dueDate} isCompleted={isClosedTask(status)} /></span>
          </li>
        ))}
        {total > tasks.length && <li className="px-4 py-2 text-xs text-muted-foreground">and {total - tasks.length} more</li>}
      </ul>
    </section>
  );
}

/** Workload figures and assigned tasks, both from one request. */
export function EmployeeWork({ userId }: { userId: string }) {
  const { data, error, refetch } = useEmployeeWork(userId);
  if (!data) {
    return <Panel title="Workload">{error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows />}</Panel>;
  }

  const { workload, tasksByStatus } = data;
  const { allocationPercent } = workload;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatTile label="Allocation" value={allocationPercent === null ? "Not set" : `${allocationPercent}%`} icon={Gauge} isAlert={(allocationPercent ?? 0) > 100} />
        <StatTile label="Open tasks" value={workload.openTasks} icon={ListTodo} />
        <StatTile label="Overdue" value={workload.overdueTasks} icon={Clock} isAlert={workload.overdueTasks > 0} />
        <StatTile label={`Due in ${DUE_SOON_DAYS} days`} value={workload.dueSoonTasks} icon={CalendarClock} />
        <StatTile label="Completed" value={workload.completedTasks} icon={CircleCheckBig} />
        <StatTile label="Projects managed" value={workload.managedProjects} icon={FolderKanban} />
      </div>
      <Panel title="Assigned tasks" description="Grouped by status, nearest deadline first">
        {tasksByStatus.length === 0 ? (
          <EmptyState icon={ListTodo} title="No assigned tasks" />
        ) : (
          tasksByStatus.map((group) => <TaskGroup key={group.status} {...group} />)
        )}
      </Panel>
    </>
  );
}
