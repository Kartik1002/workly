import type { Permission, TaskAction, TaskStatusKey } from "@workly/shared";
import { TASK_ACTIONS, TASK_STATUS_KEYS } from "@workly/shared";

/** The facts a decision depends on. The caller has already checked that the person may reach the task. */
export interface TaskFacts {
  status: TaskStatusKey;
  /** The person is the primary assignee or a collaborator. */
  isOwn: boolean;
}

type Permissions = ReadonlySet<Permission>;

/** Testers pick work up from review, then pass it or send it back. */
const TESTING_STEPS: Partial<Record<TaskStatusKey, readonly TaskStatusKey[]>> = {
  IN_REVIEW: ["TESTING"],
  TESTING: ["IN_PROGRESS", "COMPLETED"],
};

const RULES: Record<TaskAction, (permissions: Permissions, task: TaskFacts) => boolean> = {
  EDIT: (permissions) => permissions.has("task:manage"),
  ASSIGN: (permissions) => permissions.has("task:assign"),
  SET_DEADLINE: (permissions) => permissions.has("task:set_deadline"),
  DELETE: (permissions) => permissions.has("task:delete"),
  MANAGE_SUBTASKS: (permissions, task) =>
    permissions.has("task:manage") || (task.isOwn && permissions.has("task:work")),
  COMMENT: (permissions) => permissions.has("comment:create"),
  ATTACH: (permissions, task) =>
    permissions.has("attachment:create") && (task.isOwn || permissions.has("task:manage")),
};

export function canActOnTask(permissions: Permissions, task: TaskFacts, action: TaskAction): boolean {
  return RULES[action](permissions, task);
}

export function allowedTaskActions(permissions: Permissions, task: TaskFacts): TaskAction[] {
  return TASK_ACTIONS.filter((action) => canActOnTask(permissions, task, action));
}

/** The statuses this person may move the task to. */
export function allowedTaskStatuses(permissions: Permissions, task: TaskFacts): TaskStatusKey[] {
  const others = TASK_STATUS_KEYS.filter((status) => status !== task.status);
  if (permissions.has("task:manage")) return others;
  // Dropping work, or bringing it back, changes the plan and the project's progress.
  if (task.status === "CANCELLED") return [];
  if (task.isOwn && permissions.has("task:work")) return others.filter((status) => status !== "CANCELLED");
  if (task.isOwn && permissions.has("task:test")) return [...(TESTING_STEPS[task.status] ?? [])];
  return [];
}
