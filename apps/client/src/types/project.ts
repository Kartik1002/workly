// Filters and sorting of the project screens. The records themselves are typed in packages/shared.

import { PROJECT_STATUS_KEYS, type ProjectSortField } from "@workly/shared";

import type { SortDirection } from "./common";
import type { TaskPriority } from "./task";

export const PROJECT_STATUSES = PROJECT_STATUS_KEYS;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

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
