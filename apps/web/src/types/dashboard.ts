import type { DateString } from "./common";
import type { Notification } from "./notification";
import type { SampleProject } from "./project";
import type { Activity, Task, TaskPriority, TaskStatus } from "./task";
import type { UserSummary } from "./user";

export interface Deadline {
  id: string;
  kind: "TASK" | "PROJECT";
  name: string;
  projectName: string;
  owner: UserSummary | null;
  dueDate: DateString;
}

export interface MemberWorkload {
  member: UserSummary;
  onTrackCount: number;
  overdueCount: number;
}

export interface AdminDashboard {
  summary: {
    totalEmployees: number;
    activeProjects: number;
    totalTasks: number;
    completedTasks: number;
    inProgressTasks: number;
    overdueTasks: number;
  };
  tasksByPriority: { priority: TaskPriority; count: number }[];
  tasksByStatus: { status: TaskStatus; count: number }[];
  projects: SampleProject[];
  workload: MemberWorkload[];
  recentTasks: Task[];
  upcomingDeadlines: Deadline[];
}

export interface EmployeeDashboard {
  summary: {
    openTasks: number;
    dueToday: number;
    inProgress: number;
    highPriority: number;
    completed: number;
  };
  openTasks: Task[];
  completedTasks: Task[];
  upcomingDeadlines: Deadline[];
  recentActivity: Activity[];
  notifications: Notification[];
}

/** Projects and people are searched separately, through the API. */
export interface SearchResults {
  tasks: Task[];
}
