import { TASK_PRIORITY_KEYS, TASK_STATUS_KEYS, type TaskSortField, type TaskStatusKey, type TaskTypeKey } from "@workly/shared";

import type { DateString, SortDirection, Timestamp } from "./common";
import type { ProjectRef } from "./project";
import type { UserSummary } from "./user";

/** In workflow order, which is also the order of the board's columns. */
export const TASK_STATUSES = TASK_STATUS_KEYS;
export type TaskStatus = TaskStatusKey;

/** From most to least important. */
export const TASK_PRIORITIES = TASK_PRIORITY_KEYS;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

/** Filters that the list and the board share. */
export interface TaskFilters {
  search?: string;
  type?: TaskTypeKey;
  priority?: TaskPriority;
  projectId?: string;
  /** A person, or UNASSIGNED. */
  assigneeId?: string;
  /** Tasks the signed-in person is assigned to, helps with or reviews. */
  mine?: boolean;
  dueFrom?: DateString;
  dueTo?: DateString;
}

export interface TaskSort {
  by: TaskSortField;
  direction: SortDirection;
}

export interface TaskListFilters extends TaskFilters {
  status?: TaskStatus;
  sortBy?: TaskSortField;
  sortDirection?: SortDirection;
  page?: number;
  pageSize?: number;
}

// ---------- Sample data, for the dashboards and notifications until they have an API ----------

export interface SampleTask {
  id: string;
  key: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  project: ProjectRef;
  assignees: UserSummary[];
  dueDate: DateString | null;
  createdAt: Timestamp;
}

export type SampleActivityAction = "CREATED" | "STATUS_CHANGED" | "COMMENTED" | "ATTACHMENT_ADDED";

export interface SampleActivity {
  id: string;
  action: SampleActivityAction;
  /** New value or subject, for example "IN_REVIEW" or a file name. */
  detail: string | null;
  actor: UserSummary;
  task: { id: string; key: string; title: string };
  createdAt: Timestamp;
}
