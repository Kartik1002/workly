// Tables of tasks, projects and people on the dashboards.

import type { ReportDashboard, Task } from "@workly/shared";
import { FolderKanban, ListTodo, Users } from "lucide-react";
import Link from "next/link";

import { PriorityLabel, ProjectStatusBadge, TaskStatusBadge } from "@/components/shared/badges";
import { DueDate } from "@/components/shared/due-date";
import { TaskProgress } from "@/components/shared/progress-bar";
import { EmptyState } from "@/components/shared/states";
import { AvatarStack, UserLine } from "@/components/shared/user-avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { isFinished } from "@/features/projects/project-dates";
import { formatDate, formatTimestampDate } from "@/lib/dates";
import { isClosedTask } from "@/lib/task-meta";

const HEADER_ROW = "hover:bg-transparent [&>th]:h-9 [&>th]:text-xs [&>th]:text-muted-foreground [&>th:first-child]:pl-4";
const ROW = "[&>td]:py-2.5 [&>td:first-child]:pl-4";

function TaskTitle({ task }: { task: Task }) {
  return (
    <Link href={`/tasks/${task.id}`} title={task.title} className="flex items-baseline gap-2.5 hover:text-primary">
      <span className="w-14 shrink-0 font-mono text-xs text-muted-foreground">{task.key}</span>
      <span className="truncate font-medium">{task.title}</span>
    </Link>
  );
}

export function RecentTasksTable({ tasks }: { tasks: Task[] }) {
  if (tasks.length === 0) return <EmptyState icon={ListTodo} title="No tasks to show" />;
  return (
    <Table className="min-w-3xl">
      <TableHeader>
        <TableRow className={HEADER_ROW}>
          <TableHead>Task</TableHead>
          <TableHead>Priority</TableHead>
          <TableHead>Project</TableHead>
          <TableHead>Team members</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Created</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {tasks.map((task) => (
          <TableRow key={task.id} className={ROW}>
            <TableCell className="max-w-80"><TaskTitle task={task} /></TableCell>
            <TableCell><PriorityLabel priority={task.priority} /></TableCell>
            <TableCell className="max-w-44 truncate text-muted-foreground">{task.project.name}</TableCell>
            <TableCell><AvatarStack users={[...(task.assignee ? [task.assignee] : []), ...task.collaborators]} /></TableCell>
            <TableCell><TaskStatusBadge status={task.status} /></TableCell>
            <TableCell className="text-xs text-muted-foreground">{formatTimestampDate(task.createdAt)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function MyTasksTable({ tasks }: { tasks: Task[] }) {
  return (
    <Table className="min-w-2xl">
      <TableHeader>
        <TableRow className={HEADER_ROW}>
          <TableHead>Task</TableHead>
          <TableHead>Project</TableHead>
          <TableHead>Priority</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Due date</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {tasks.map((task) => (
          <TableRow key={task.id} className={ROW}>
            <TableCell className="max-w-72"><TaskTitle task={task} /></TableCell>
            <TableCell className="max-w-44 truncate text-muted-foreground">{task.project.name}</TableCell>
            <TableCell><PriorityLabel priority={task.priority} /></TableCell>
            <TableCell><TaskStatusBadge status={task.status} /></TableCell>
            <TableCell><DueDate date={task.dueDate} isCompleted={isClosedTask(task.status)} /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function ProjectOverviewTable({ projects }: { projects: ReportDashboard["projects"]["items"] }) {
  if (projects.length === 0) return <EmptyState icon={FolderKanban} title="No projects to show" />;
  return (
    <Table className="min-w-3xl">
      <TableHeader>
        <TableRow className={HEADER_ROW}>
          <TableHead>Project</TableHead>
          <TableHead>Manager</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="w-48">Progress</TableHead>
          <TableHead>Start</TableHead>
          <TableHead>Delivery</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {projects.map((project) => (
          <TableRow key={project.id} className={ROW}>
            <TableCell className="max-w-72">
              <Link href={`/projects/${project.id}`} title={project.name} className="flex items-baseline gap-2.5 hover:text-primary">
                <span className="w-14 shrink-0 font-mono text-xs text-muted-foreground">{project.key}</span>
                <span className="truncate font-medium">{project.name}</span>
              </Link>
            </TableCell>
            <TableCell className="max-w-44 truncate">{project.manager.name}</TableCell>
            <TableCell><ProjectStatusBadge status={project.status} /></TableCell>
            <TableCell><TaskProgress progress={project.progress} label={`${project.name} progress`} /></TableCell>
            <TableCell className="text-xs text-muted-foreground">{formatDate(project.startDate)}</TableCell>
            <TableCell><DueDate date={project.endDate} isCompleted={isFinished({ status: project.status, isArchived: false })} /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function TeamOverviewTable({ team }: { team: NonNullable<ReportDashboard["team"]>["items"] }) {
  if (team.length === 0) return <EmptyState icon={Users} title="Nobody to show" />;
  return (
    <Table className="min-w-3xl">
      <TableHeader>
        <TableRow className={HEADER_ROW}>
          <TableHead>Employee</TableHead>
          <TableHead>Department</TableHead>
          <TableHead>Role</TableHead>
          <TableHead className="text-right">Assigned tasks</TableHead>
          <TableHead className="text-right">Completed</TableHead>
          <TableHead className="pl-8">Current workload</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {team.map(({ user, department, role, assignedTasks, completedTasks, openTasks, overdueTasks }) => (
          <TableRow key={user.id} className={ROW}>
            <TableCell className="max-w-64"><Link href={`/team/${user.id}`} className="block hover:text-primary"><UserLine user={user} /></Link></TableCell>
            <TableCell className="text-muted-foreground">{department ?? "None"}</TableCell>
            <TableCell className="text-muted-foreground">{role}</TableCell>
            <TableCell className="text-right tabular-nums">{assignedTasks}</TableCell>
            <TableCell className="text-right tabular-nums">{completedTasks}</TableCell>
            <TableCell className="pl-8 tabular-nums">
              {openTasks} open
              {overdueTasks > 0 && <span className="font-medium text-red-700">, {overdueTasks} overdue</span>}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
