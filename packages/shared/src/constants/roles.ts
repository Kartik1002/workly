// The six roles and the permissions they start with. A company can change its own copy.

import { PERMISSION_KEYS, type Permission } from "./permissions.js";

export const ROLE_KEYS = ["ADMIN", "PROJECT_MANAGER", "TEAM_LEAD", "DEVELOPER", "TESTER", "VIEWER"] as const;

export type RoleKey = (typeof ROLE_KEYS)[number];

export const ROLE_NAMES: Record<RoleKey, string> = {
  ADMIN: "Administrator",
  PROJECT_MANAGER: "Project Manager",
  TEAM_LEAD: "Team Lead",
  DEVELOPER: "Developer",
  TESTER: "Tester",
  VIEWER: "Viewer",
};

/** Given to each new organisation. Its administrators can change every role except their own. */
export const DEFAULT_ROLES: Record<RoleKey, { description: string; permissions: readonly Permission[] }> = {
  ADMIN: { description: "Manages the organisation and reaches every project.", permissions: PERMISSION_KEYS },
  PROJECT_MANAGER: {
    description: "Runs the projects they are assigned to.",
    permissions: [
      "user:read",
      "project:create",
      "project:update",
      "project:manage_members",
      "milestone:manage",
      "task:create",
      "task:manage",
      "task:assign",
      "task:set_deadline",
      "task:delete",
      "comment:create",
      "comment:moderate",
      "attachment:create",
      "report:view",
    ],
  },
  TEAM_LEAD: {
    description: "Coordinates the tasks of their projects.",
    permissions: [
      "user:read",
      "task:create",
      "task:manage",
      "task:assign",
      "comment:create",
      "attachment:create",
      "report:view",
    ],
  },
  DEVELOPER: {
    description: "Works on the tasks assigned to them.",
    permissions: ["user:read", "task:work", "comment:create", "attachment:create"],
  },
  TESTER: {
    description: "Tests assigned tasks and reports bugs.",
    permissions: ["user:read", "task:test", "bug:report", "comment:create", "attachment:create"],
  },
  VIEWER: { description: "Reads the projects they are a member of.", permissions: [] },
};
