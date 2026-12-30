import { PROJECT_STATUS_KEYS, type ProjectSortField } from "@workly/shared";

import type { DateString, SortDirection } from "./common";
import type { TaskPriority } from "./task";
import type { UserSummary } from "./user";

export const PROJECT_STATUSES = PROJECT_STATUS_KEYS;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export interface ProjectRef {
  id: string;
  key: string;
  name: string;
}

export interface ProjectSort {
  by: ProjectSortField;
  direction: SortDirection;
}

export interface ProjectFilters {
  search?: string;
  status?: ProjectStatus;
  priority?: TaskPriority;
  /** Lists archived projects instead of current ones. */
  archived?: boolean;
  sortBy?: ProjectSortField;
  sortDirection?: SortDirection;
  page?: number;
  pageSize?: number;
}

export interface ProjectTaskFilters {
  search?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}

/** A project of the sample tasks. Real ones have the type `Project` in @workly/shared. */
export interface SampleProject extends ProjectRef {
  client: string;
  description: string;
  status: ProjectStatus;
  manager: UserSummary;
  members: UserSummary[];
  startDate: DateString;
  endDate: DateString;
  taskCount: number;
  completedTaskCount: number;
  progress: number;
}
