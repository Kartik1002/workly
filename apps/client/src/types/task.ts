// Filters and sorting of the task screens. The records themselves are typed in packages/shared.

import { TASK_PRIORITY_KEYS, TASK_STATUS_KEYS, type TaskSortField, type TaskStatusKey, type TaskTypeKey } from "@workly/shared";

import type { DateString, SortDirection } from "./common";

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
