/** Roles, permissions and lists the product needs in every environment. */

export const PERMISSIONS = {
  "user:manage": "Add, edit and deactivate team members",
  "role:assign": "Change a person's role",
  "project:read_all": "See projects they are not a member of",
  "project:create": "Create projects",
  "project:update": "Edit projects and their members",
  "project:delete": "Move projects to the trash",
  "milestone:manage": "Create and edit milestones and features",
  "task:create": "Create tasks",
  "task:update": "Edit tasks and change their status",
  "task:delete": "Move tasks to the trash",
  "task:restore": "Restore tasks from the trash",
  "comment:create": "Comment on tasks",
  "comment:moderate": "Remove other people's comments",
  "report:view": "See organisation-wide dashboards",
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;

const ALL = Object.keys(PERMISSIONS) as PermissionKey[];

/** First proposal. To be confirmed when authorization is built. */
export const ROLES: { key: string; name: string; description: string; permissions: PermissionKey[] }[] = [
  { key: "ADMIN", name: "Administrator", description: "Full access to the organisation.", permissions: ALL },
  {
    key: "MANAGER",
    name: "Manager",
    description: "Runs projects and the people on them.",
    permissions: ALL.filter((key) => key !== "role:assign"),
  },
  {
    key: "EMPLOYEE",
    name: "Employee",
    description: "Works on tasks in their own projects.",
    permissions: ["task:create", "task:update", "comment:create"],
  },
];

export const DEPARTMENTS = ["Design", "Engineering", "Operations", "Quality"];
