/**
 * Every permission in Workly. Except for `project:read_all`, project and task permissions apply only to
 * projects the user is a member of.
 */
export const PERMISSIONS = {
  "user:read": "See the people in the organisation",
  "user:manage": "Add, edit and deactivate people",
  "role:manage": "Change what each role may do",
  "organization:manage": "Change company settings, such as how long the trash is kept",
  "project:read_all": "Reach every project without being a member",
  "project:create": "Create projects",
  "project:update": "Edit project details and dates",
  "project:manage_members": "Add and remove project members",
  "project:delete": "Move projects to the trash",
  "milestone:manage": "Create and edit milestones and features",
  "task:create": "Create tasks",
  "task:manage": "Edit any task in the project",
  "task:assign": "Choose who works on a task",
  "task:set_deadline": "Change task deadlines",
  "task:delete": "Delete and restore tasks",
  "task:purge": "Permanently delete tasks from the trash",
  "task:work": "Update status and subtasks of own tasks",
  "task:test": "Move own tasks through testing",
  "bug:report": "Create a task that describes a bug",
  "comment:create": "Comment on tasks",
  "comment:moderate": "Remove other people's comments",
  "attachment:create": "Upload files to own tasks",
  "report:view": "See progress and workload reports",
} as const;

export type Permission = keyof typeof PERMISSIONS;

export const PERMISSION_KEYS = Object.keys(PERMISSIONS) as Permission[];

export function isPermission(value: string): value is Permission {
  return Object.hasOwn(PERMISSIONS, value);
}
