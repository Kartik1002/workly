// Dashboard for managers: filters, numbers, charts and tables.

"use client";

import { UPCOMING_DEADLINE_DAYS } from "@workly/shared";
import { CircleCheckBig, Clock, FolderKanban, ListTodo, LoaderCircle, Users, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { DateFilter } from "@/components/shared/fields";
import { PageHeader, Panel } from "@/components/shared/page";
import { ProjectPicker } from "@/components/shared/search-picker";
import { ErrorState, LoadingRows } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { useReportDashboard } from "@/hooks/use-dashboard";
import type { Option } from "@/lib/task-meta";
import { cn } from "@/lib/utils";

import { PriorityChart, ProgressChart, StatusChart, WorkloadChart } from "./charts";
import { DeadlineList } from "./deadline-list";
import { ProjectOverviewTable, RecentTasksTable, TeamOverviewTable } from "./overview-tables";
import { StatTile } from "./stat-tile";

const NO_CHOICES: { project?: Option; from: string; to: string } = { from: "", to: "" };

function ViewAll({ href, label }: { href: string; label: string }) {
  return <Link href={href} className="shrink-0 text-xs font-medium text-primary hover:underline">{label}</Link>;
}

/** Says when a panel shows only the first of a longer list. */
const describeList = (text: string, shown: number, total: number) => (shown < total ? `${text}. Showing ${shown} of ${total}` : text);

export function ReportDashboard() {
  const [choices, setChoices] = useState(NO_CHOICES);
  const { project, from, to } = choices;
  const isRangeValid = !from || !to || from <= to;
  const { data, error, isPlaceholderData, refetch } = useReportDashboard(
    { projectId: project?.value, from: from || undefined, to: to || undefined },
    isRangeValid,
  );
  const change = (next: Partial<typeof NO_CHOICES>) => setChoices({ ...choices, ...next });
  const hasDates = Boolean(from || to);

  const scope = project ? project.label : data?.isCompanyWide ? "Every project and team." : "The projects you belong to.";
  return (
    <>
      <PageHeader
        title="Overview"
        description={data ? scope : undefined}
        actions={
          <>
            <ProjectPicker className="w-44" placeholder="All projects" value={project} onChange={(value) => change({ project: value })} />
            <DateFilter label="Tasks created from" value={from} onChange={(value) => change({ from: value })} />
            <DateFilter label="to" value={to} onChange={(value) => change({ to: value })} />
            {(project || hasDates) && <Button variant="ghost" size="sm" onClick={() => setChoices(NO_CHOICES)}><X aria-hidden />Clear</Button>}
          </>
        }
      />
      {!isRangeValid && <p role="alert" className="text-sm text-red-700">The end date must be on or after the start date.</p>}
      {hasDates && isRangeValid && (
        <p className="text-sm text-muted-foreground">
          The dates apply to the task numbers, the status and priority charts and recent tasks. Projects, team and deadlines show today&apos;s state.
        </p>
      )}

      {error && isRangeValid ? (
        <Panel><ErrorState error={error} onRetry={() => void refetch()} /></Panel>
      ) : !data ? (
        <Panel><LoadingRows rows={8} /></Panel>
      ) : (
        <div aria-busy={isPlaceholderData} className={cn("space-y-5 transition-opacity", isPlaceholderData && "opacity-60")}>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <StatTile label="Total Employees" value={data.summary.totalEmployees} icon={Users} hint={data.isCompanyWide ? undefined : project ? "In this project" : "In your projects"} />
            <StatTile label="Active Projects" value={data.summary.activeProjects} icon={FolderKanban} hint="Including at risk" />
            <StatTile label="Total Tasks" value={data.summary.totalTasks} icon={ListTodo} />
            <StatTile label="Completed Tasks" value={data.summary.completedTasks} icon={CircleCheckBig} />
            <StatTile label="In Progress Tasks" value={data.summary.inProgressTasks} icon={LoaderCircle} />
            <StatTile label="Overdue Tasks" value={data.summary.overdueTasks} icon={Clock} isAlert={data.summary.overdueTasks > 0} />
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Panel title="Tasks by status" description="Every task, in workflow order"><StatusChart data={data.tasksByStatus} /></Panel>
            <Panel title="Tasks by priority" description="Open tasks only"><PriorityChart data={data.tasksByPriority} /></Panel>
            <Panel title="Project progress" description="Share of tasks completed"><ProgressChart projects={data.projects.items} /></Panel>
            {data.team && <Panel title="Team workload" description="Open tasks of the busiest people"><WorkloadChart team={data.team.items} /></Panel>}
          </div>

          <Panel title="Recent tasks" action={<ViewAll href="/tasks" label="All tasks" />}><RecentTasksTable tasks={data.recentTasks} /></Panel>
          <Panel title="Upcoming deadlines" description={`Tasks and projects due in the next ${UPCOMING_DEADLINE_DAYS} days`} action={<ViewAll href="/calendar" label="Calendar" />}>
            <DeadlineList deadlines={data.upcomingDeadlines} />
          </Panel>

          <Panel
            title="Project overview"
            description={describeList(project ? "The chosen project" : "Unfinished projects, nearest delivery first", data.projects.items.length, data.projects.total)}
            action={<ViewAll href="/projects" label="All projects" />}
          >
            <ProjectOverviewTable projects={data.projects.items} />
          </Panel>
          {data.team && (
            <Panel title="Team overview" description={describeList("Most open tasks first", data.team.items.length, data.team.total)} action={<ViewAll href="/team" label="All people" />}>
              <TeamOverviewTable team={data.team.items} />
            </Panel>
          )}
        </div>
      )}
    </>
  );
}
