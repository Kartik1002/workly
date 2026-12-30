import { addDays, today } from "@/lib/dates";
import { byNewest, getDb, getLiveTasks, includesText, respond, type TaskRecord, toProject, toTask, toUserSummary } from "@/mocks/db";
import type { AdminDashboard, Deadline, EmployeeDashboard, SearchResults } from "@/types/dashboard";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/types/task";

import { getOwnNotifications } from "./notifications.service";
import { getActivity } from "./tasks.service";

const UPCOMING_DAYS = 14;

const isOpen = (task: TaskRecord) => task.status !== "COMPLETED";
const isOverdue = (task: TaskRecord) => isOpen(task) && task.dueDate !== null && task.dueDate < today();
const isUpcoming = (date: string) => date >= today() && date <= addDays(today(), UPCOMING_DAYS);
const byDueDate = (a: { dueDate: string | null }, b: { dueDate: string | null }) =>
  (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");

function toTaskDeadlines(tasks: TaskRecord[]): Deadline[] {
  return tasks.flatMap((record) => {
    if (!isOpen(record) || record.dueDate === null || !isUpcoming(record.dueDate)) return [];
    const task = toTask(record);
    return [
      {
        id: record.id,
        kind: "TASK" as const,
        name: record.title,
        projectName: task.project.name,
        owner: task.assignees[0] ?? null,
        dueDate: record.dueDate,
      },
    ];
  });
}

export function getAdminDashboard(): Promise<AdminDashboard> {
  const db = getDb();
  const tasks = getLiveTasks();
  const projects = db.projects.map(toProject);
  const activeProjects = projects.filter((project) => project.status === "ACTIVE");

  const projectDeadlines: Deadline[] = projects
    .filter((project) => project.status !== "COMPLETED" && isUpcoming(project.endDate))
    .map((project) => ({
      id: project.id,
      kind: "PROJECT",
      name: project.name,
      projectName: project.client,
      owner: project.manager,
      dueDate: project.endDate,
    }));

  const workload = db.users
    .map((user) => {
      const open = tasks.filter((task) => isOpen(task) && task.assigneeIds.includes(user.id));
      const overdueCount = open.filter(isOverdue).length;
      return { member: toUserSummary(user.id), onTrackCount: open.length - overdueCount, overdueCount };
    })
    .filter((entry) => entry.onTrackCount + entry.overdueCount > 0)
    .sort((a, b) => b.onTrackCount + b.overdueCount - (a.onTrackCount + a.overdueCount));

  return respond({
    summary: {
      totalEmployees: db.users.length,
      activeProjects: activeProjects.length,
      totalTasks: tasks.length,
      completedTasks: tasks.filter((task) => !isOpen(task)).length,
      inProgressTasks: tasks.filter((task) => task.status === "IN_PROGRESS").length,
      overdueTasks: tasks.filter(isOverdue).length,
    },
    tasksByPriority: TASK_PRIORITIES.map((priority) => ({
      priority,
      count: tasks.filter((task) => isOpen(task) && task.priority === priority).length,
    })),
    tasksByStatus: TASK_STATUSES.map((status) => ({
      status,
      count: tasks.filter((task) => task.status === status).length,
    })),
    projects: projects.filter((project) => project.status === "ACTIVE" || project.status === "ON_HOLD"),
    workload,
    recentTasks: [...tasks].sort(byNewest).slice(0, 6).map(toTask),
    upcomingDeadlines: [...toTaskDeadlines(tasks), ...projectDeadlines].sort(byDueDate).slice(0, 7),
  });
}

export function getEmployeeDashboard(): Promise<EmployeeDashboard> {
  const { currentUserId } = getDb();
  const mine = getLiveTasks().filter((task) => task.assigneeIds.includes(currentUserId));
  const open = mine.filter(isOpen).sort(byDueDate);
  const completed = mine.filter((task) => !isOpen(task));

  return respond({
    summary: {
      openTasks: open.length,
      dueToday: open.filter((task) => task.dueDate === today()).length,
      inProgress: open.filter((task) => task.status === "IN_PROGRESS").length,
      highPriority: open.filter((task) => task.priority === "HIGH" || task.priority === "URGENT").length,
      completed: completed.length,
    },
    openTasks: open.map(toTask),
    completedTasks: completed.map(toTask),
    upcomingDeadlines: toTaskDeadlines(mine).sort(byDueDate).slice(0, 5),
    recentActivity: getActivity(mine.map((task) => task.id)).slice(0, 6),
    notifications: getOwnNotifications().slice(0, 4),
  });
}

const SEARCH_LIMIT = 5;

export function search(query: string): Promise<SearchResults> {
  const db = getDb();
  return respond({
    tasks: getLiveTasks()
      .filter((task) => includesText(query, task.title, task.key))
      .slice(0, SEARCH_LIMIT)
      .map(toTask),
    projects: db.projects
      .filter((project) => includesText(query, project.name, project.client, project.key))
      .slice(0, SEARCH_LIMIT)
      .map(toProject),
    members: db.users
      .filter((user) => includesText(query, user.name, user.jobTitle))
      .slice(0, SEARCH_LIMIT)
      .map((user) => toUserSummary(user.id)),
  });
}
