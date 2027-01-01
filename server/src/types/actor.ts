// The signed-in person as the services see them.

import type { Permission, RoleKey } from "@workly/shared";

/** The signed-in person, read from the database on every request. Nothing here comes from the client. */
export interface Actor {
  sessionId: string;
  userId: string;
  organizationId: string;
  /** Of the company. "Today" always means the day there. */
  timeZone: string;
  /** In a shared demo company, where most changes are refused. */
  isDemo: boolean;
  roleKey: RoleKey;
  permissions: ReadonlySet<Permission>;
}
