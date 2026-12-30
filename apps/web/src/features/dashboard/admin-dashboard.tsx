"use client";

import { CircleCheckBig, Clock, FolderKanban, ListTodo, LoaderCircle, Users } from "lucide-react";
import Link from "next/link";

import { ProjectStatusBadge } from "@/components/shared/badges";
import { PageHeader, Panel } from "@/components/shared/page";
import { ProgressBar } from "@/components/shared/progress-bar";
import { ErrorState, LoadingRows } from "@/components/shared/states";
import { TaskTable } from "@/features/tasks/task-table";
import { useAdminDashboard } from "@/hooks/use-dashboard";

import { PriorityChart, StatusChart, WorkloadChart } from "./charts";
import { DeadlineList } from "./deadline-list";
import { StatTile } from "./stat-tile";

function ViewAll({ href, label }: { href: string; label: string }) {
  return <Link href={href} className="shrink-0 text-xs font-medium text-primary hover:underline">{label}</Link>;
}

export function AdminDashboard() {
  const { data, error, refetch } = useAdminDashboard();

  if (!data) {
    return <Panel>{error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows rows={8} />}</Panel>;
  }

  const { summary } = data;

  return (
    <>
      <PageHeader title="Overview" description="Delivery across every project and team." />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatTile label="Total Employees" value={summary.totalEmployees} icon={Users} />
        <StatTile label="Active Projects" value={summary.activeProjects} icon={FolderKanban} />
        <StatTile label="Total Tasks" value={summary.totalTasks} icon={ListTodo} />
        <StatTile label="Completed Tasks" value={summary.completedTasks} icon={CircleCheckBig} />
        <StatTile label="In Progress Tasks" value={summary.inProgressTasks} icon={LoaderCircle} />
        <StatTile label="Overdue Tasks" value={summary.overdueTasks} icon={Clock} isAlert={summary.overdueTasks > 0} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Panel title="Tasks by status" description="Every task, in workflow order"><StatusChart data={data.tasksByStatus} /></Panel>
        <Panel title="Open tasks by priority" description="Completed tasks are not counted"><PriorityChart data={data.tasksByPriority} /></Panel>
        <Panel title="Project progress" description="Share of tasks completed" action={<ViewAll href="/projects" label="All projects" />} className="lg:col-span-2 xl:col-span-1">
          <ul className="space-y-4 px-4 pb-4">
            {data.projects.map((project) => (
              <li key={project.id} className="space-y-1.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <Link href={`/projects/${project.id}`} className="truncate font-medium hover:text-primary">{project.name}</Link>
                  {project.status !== "ACTIVE" && <ProjectStatusBadge status={project.status} />}
                </div>
                <ProgressBar value={project.progress} label={`${project.name} progress`} />
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Panel title="Team workload" description="Open tasks assigned to each person"><WorkloadChart data={data.workload} /></Panel>
        <Panel title="Upcoming deadlines" description="Tasks and projects due in the next 14 days" action={<ViewAll href="/calendar" label="Calendar" />}>
          <DeadlineList deadlines={data.upcomingDeadlines} />
        </Panel>
      </div>

      <Panel title="Recent tasks" action={<ViewAll href="/tasks" label="All tasks" />}>
        <TaskTable tasks={data.recentTasks} dateColumn="createdAt" />
      </Panel>
    </>
  );
}
