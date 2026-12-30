import type { DateString } from "./common";
import type { UserSummary } from "./user";

export const PROJECT_STATUSES = ["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export interface ProjectRef {
  id: string;
  key: string;
  name: string;
}

export interface Project extends ProjectRef {
  client: string;
  description: string;
  status: ProjectStatus;
  manager: UserSummary;
  members: UserSummary[];
  startDate: DateString;
  endDate: DateString;
  taskCount: number;
  completedTaskCount: number;
  /** Whole percentage from 0 to 100, calculated by the server. */
  progress: number;
}

export interface ProjectFilters {
  search?: string;
  status?: ProjectStatus;
}

export interface CreateProjectInput {
  name: string;
  key: string;
  client: string;
  description: string;
  status: ProjectStatus;
  managerId: string;
  memberIds: string[];
  startDate: DateString;
  endDate: DateString;
}
