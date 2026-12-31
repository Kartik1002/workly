// Dashboard of an employee: own numbers, tasks, notifications and activity.

"use client";

import { DUE_SOON_DAYS, type PersonalDashboard as PersonalDashboardData } from "@workly/shared";
import { CalendarClock, CalendarDays, CircleCheckBig, Clock, Flame, History, ListTodo, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ActivityList } from "@/components/shared/activity-feed";
import { PageHeader, Panel } from "@/components/shared/page";
import { ProjectPicker } from "@/components/shared/search-picker";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RecentNotifications } from "@/features/notifications/recent-notifications";
import { usePersonalDashboard } from "@/hooks/use-dashboard";
import type { Option } from "@/lib/task-meta";
import { cn } from "@/lib/utils";

import { MyTasksTable } from "./overview-tables";
import { StatTile } from "./stat-tile";

/** Most urgent first. */
const GROUPS = [
  { key: "overdue", label: "Overdue" },
  { key: "dueToday", label: "Due today" },
  { key: "upcoming", label: "Upcoming" },
  { key: "highPriority", label: "High priority" },
] as const;
type GroupKey = (typeof GROUPS)[number]["key"];

function TaskGroups({ data }: { data: PersonalDashboardData }) {
  const [chosen, setChosen] = useState<GroupKey>();
  // Until someone chooses, the most urgent group that has tasks is open.
  const group = chosen ?? GROUPS.find(({ key }) => data[key].total > 0)?.key ?? "dueToday";
  const { items, total } = data[group];
  return (
    <Panel title="My tasks" action={<Link href="/my-tasks" className="text-xs font-medium text-primary hover:underline">Open My Tasks</Link>}>
      <div className="overflow-x-auto px-4 pb-3">
        <Tabs value={group} onValueChange={(next: GroupKey) => setChosen(next)}>
          <TabsList aria-label="Task group">
            {GROUPS.map(({ key, label }) => (
              <TabsTrigger key={key} value={key}>{label}<span className="text-xs text-muted-foreground tabular-nums">{data[key].total}</span></TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      {items.length > 0 ? <MyTasksTable tasks={items} /> : <EmptyState icon={CircleCheckBig} title="Nothing here" description="You have no tasks in this group." />}
      {total > items.length && <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">Showing {items.length} of {total}, nearest due date first.</p>}
    </Panel>
  );
}

export function PersonalDashboard({ firstName }: { firstName: string }) {
  const [project, setProject] = useState<Option>();
  const { data, error, isPlaceholderData, refetch } = usePersonalDashboard(project?.value);

  return (
    <>
      <PageHeader
        title={`Hello, ${firstName}`}
        description="Your work, deadlines and updates."
        actions={<ProjectPicker className="w-44" placeholder="All projects" value={project} onChange={setProject} />}
      />
      {error ? (
        <Panel><ErrorState error={error} onRetry={() => void refetch()} /></Panel>
      ) : !data ? (
        <Panel><LoadingRows rows={8} /></Panel>
      ) : (
        <div aria-busy={isPlaceholderData} className={cn("space-y-5 transition-opacity", isPlaceholderData && "opacity-60")}>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
            <StatTile label="My Total Tasks" value={data.summary.totalTasks} icon={ListTodo} />
            <StatTile label="Completed" value={data.summary.completedTasks} icon={CircleCheckBig} />
            <StatTile label="In Progress" value={data.summary.inProgressTasks} icon={LoaderCircle} />
            <StatTile label="Overdue" value={data.overdue.total} icon={Clock} isAlert={data.overdue.total > 0} />
            <StatTile label="Due Today" value={data.dueToday.total} icon={CalendarClock} />
            <StatTile label="Upcoming" value={data.upcoming.total} icon={CalendarDays} hint={`Next ${DUE_SOON_DAYS} days`} />
            <StatTile label="High Priority" value={data.highPriority.total} icon={Flame} hint="Open tasks" />
          </div>
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="min-w-0 space-y-5">
              <TaskGroups data={data} />
              <Panel title="Recent activity" description="On your tasks">
                {data.recentActivity.length > 0 ? <ActivityList events={data.recentActivity} showTask /> : <EmptyState icon={History} title="No activity yet" />}
              </Panel>
            </div>
            <RecentNotifications />
          </div>
        </div>
      )}
    </>
  );
}
