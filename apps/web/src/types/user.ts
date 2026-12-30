import type { RoleKey } from "@workly/shared";

import type { ProjectRef } from "./project";

export type UserRole = RoleKey;

export interface UserSummary {
  id: string;
  name: string;
  jobTitle: string;
}

export interface User extends UserSummary {
  email: string;
  department: string;
  role: UserRole;
  skills: string[];
  location: string;
  joinedAt: string;
  bio: string;
}

export interface TeamMember extends User {
  projects: ProjectRef[];
  openTaskCount: number;
}

export interface TeamFilters {
  search?: string;
  department?: string;
  role?: UserRole;
}

export type MemberInput = Pick<User, "name" | "email" | "jobTitle" | "department" | "role" | "skills">;
