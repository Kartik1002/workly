"use client";

import { CalendarClock, CircleCheckBig, Flame, ListTodo, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { PageHeader, Panel } from "@/components/shared/page";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NotificationList } from "@/features/notifications/notification-list";
import { useEmployeeDashboard } from "@/hooks/use-dashboard";
import { today } from "@/lib/dates";
import type { EmployeeDashboard as EmployeeDashboardData } from "@/types/dashboard";
import type { SampleTask } from "@/types/task";

import { DeadlineList } from "./deadline-list";
import { SampleActivityList } from "./sample-activity";
import { SampleTaskTable } from "./sample-task-table";
import { StatTile } from "./stat-tile";

type TaskGroup = "assigned" | "today" | "in-progress" | "high-priority" | "completed";

const GROUP_LABELS: Record<TaskGroup, string> = {
  assigned: "Assigned",
  today: "Due today",
  "in-progress": "In progress",
  "high-priority": "High priority",
  completed: "Completed",
};

function getTasks(data: EmployeeDashboardData, group: TaskGroup): SampleTask[] {
  switch (group) {
    case "assigned":
      return data.openTasks;
    case "today":
      return data.openTasks.filter((task) => task.dueDate === today());
    case "in-progress":
      return data.openTasks.filter((task) => task.status === "IN_PROGRESS");
    case "high-priority":
      return data.openTasks.filter((task) => task.priority === "HIGH" || task.priority === "CRITICAL");
    case "completed":
      return data.completedTasks;
  }
}

export function EmployeeDashboard({ firstName }: { firstName: string }) {
  const [group, setGroup] = useState<TaskGroup>("assigned");
  const { data, error, refetch } = useEmployeeDashboard();

  if (!data) {
    return <Panel>{error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows rows={8} />}</Panel>;
  }

  const { summary } = data;
  const tasks = getTasks(data, group);

  return (
    <>
      <PageHeader title={`Hello, ${firstName}`} description="Your work, deadlines and updates." />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatTile label="Assigned to Me" value={summary.openTasks} icon={ListTodo} />
        <StatTile label="Due Today" value={summary.dueToday} icon={CalendarClock} isAlert={summary.dueToday > 0} />
        <StatTile label="In Progress" value={summary.inProgress} icon={LoaderCircle} />
        <StatTile label="High Priority" value={summary.highPriority} icon={Flame} />
        <StatTile label="Completed" value={summary.completed} icon={CircleCheckBig} />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-5">
          <Panel title="My tasks" action={<Link href="/my-tasks" className="text-xs font-medium text-primary hover:underline">Open My Tasks</Link>}>
            <div className="overflow-x-auto px-4 pb-3">
              <Tabs value={group} onValueChange={(next: TaskGroup) => setGroup(next)}>
                <TabsList aria-label="Task group">
                  {Object.entries(GROUP_LABELS).map(([value, label]) => <TabsTrigger key={value} value={value}>{label}</TabsTrigger>)}
                </TabsList>
              </Tabs>
            </div>
            {tasks.length > 0 ? <SampleTaskTable tasks={tasks} showAssignee={false} /> : <EmptyState icon={CircleCheckBig} title="Nothing here" description="You have no tasks in this group." />}
          </Panel>
          <Panel title="Recent activity" description="On tasks assigned to you">
            <div className="px-4 pb-4"><SampleActivityList activity={data.recentActivity} /></div>
          </Panel>
        </div>
        <div className="space-y-5">
          <Panel title="Upcoming deadlines"><DeadlineList deadlines={data.upcomingDeadlines} showOwner={false} /></Panel>
          <Panel title="Notifications" action={<Link href="/notifications" className="text-xs font-medium text-primary hover:underline">View all</Link>}>
            <NotificationList notifications={data.notifications} />
          </Panel>
        </div>
      </div>
    </>
  );
}
