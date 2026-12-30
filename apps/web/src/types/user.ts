import type { Permission, RoleKey, UserSortField, UserStatus } from "@workly/shared";

import type { DateString, SortDirection } from "./common";

export type UserRole = RoleKey;

export interface UserSummary {
  id: string;
  name: string;
  jobTitle: string;
  /** Path on the API. Missing for people in the sample data. */
  avatarUrl?: string | null;
}

/** A person in the sample projects and tasks. */
export interface SampleUser extends UserSummary {
  email: string;
  department: string;
  role: UserRole;
  skills: string[];
  location: string;
  joinedAt: DateString;
  bio: string;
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
