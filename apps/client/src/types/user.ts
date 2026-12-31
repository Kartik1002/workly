// Filters and sorting of the team screens. The records themselves are typed in packages/shared.

import type { Permission, RoleKey, UserSortField, UserStatus } from "@workly/shared";

import type { SortDirection } from "./common";

export type UserRole = RoleKey;

export interface UserSummary {
  id: string;
  name: string;
  jobTitle: string;
  /** Path on the API. Missing for Workly itself, which has no picture. */
  avatarUrl?: string | null;
}

export interface EmployeeSort {
  by: UserSortField;
  direction: SortDirection;
}

export interface EmployeeFilters {
  search?: string;
  departmentId?: string;
  role?: UserRole;
  /** People whose role allows this. */
  permission?: Permission;
  /** People must have all of these skills. */
  skillIds?: string[];
  status?: UserStatus;
  sortBy?: UserSortField;
  sortDirection?: SortDirection;
  page?: number;
  pageSize?: number;
}

export interface AllocationFilters {
  userId?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}
