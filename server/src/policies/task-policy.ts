// Who may do what with a task, as functions without a database, so every combination can be tested.

import type { Permission, TaskAction, TaskStatusKey } from "@workly/shared";
import { TASK_ACTIONS, TASK_STATUS_KEYS } from "@workly/shared";

/** The facts a decision depends on. The caller has already checked that the person may reach the task. */
export interface TaskFacts {
  status: TaskStatusKey;
  /** The person is the primary assignee or a collaborator. */
  isOwn: boolean;
  /** The person reviews or tests the result. */
  isReviewer: boolean;
  /** Another task must be finished first. */
  isBlocked: boolean;
}

type Permissions = ReadonlySet<Permission>;

/** For testers and reviewers: pick work up from review, then pass it or send it back. */
const TESTING_STEPS: Partial<Record<TaskStatusKey, readonly TaskStatusKey[]>> = {
  IN_REVIEW: ["IN_PROGRESS", "TESTING"],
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
    permissions.has("attachment:create") && (task.isOwn || task.isReviewer || permissions.has("task:manage")),
  LOG_TIME: (permissions, task) =>
    permissions.has("task:manage") || ((task.isOwn || task.isReviewer) && (permissions.has("task:work") || permissions.has("task:test"))),
};

export function canActOnTask(permissions: Permissions, task: TaskFacts, action: TaskAction): boolean {
  return RULES[action](permissions, task);
}

export function allowedTaskActions(permissions: Permissions, task: TaskFacts): TaskAction[] {
  return TASK_ACTIONS.filter((action) => canActOnTask(permissions, task, action));
}

/** The statuses this person may move the task to. A blocked task cannot be completed by anyone. */
export function allowedTaskStatuses(permissions: Permissions, task: TaskFacts): TaskStatusKey[] {
  const statuses = permittedStatuses(permissions, task);
  return task.isBlocked ? statuses.filter((status) => status !== "COMPLETED") : statuses;
}

function permittedStatuses(permissions: Permissions, task: TaskFacts): TaskStatusKey[] {
  const others = TASK_STATUS_KEYS.filter((status) => status !== task.status);
  if (permissions.has("task:manage")) return others;
  // Dropping work, or bringing it back, changes the plan and the project's progress.
  if (task.status === "CANCELLED") return [];
  if (task.isOwn && permissions.has("task:work")) return others.filter((status) => status !== "CANCELLED");
  const canCheck = permissions.has("task:test") ? task.isOwn || task.isReviewer : task.isReviewer && permissions.has("task:work");
  return canCheck ? [...(TESTING_STEPS[task.status] ?? [])] : [];
}

/** The owner of a subtask may report progress on it without being on the task itself. */
export function canSetSubtaskStatus(permissions: Permissions, task: TaskFacts, isOwner: boolean): boolean {
  if (canActOnTask(permissions, task, "MANAGE_SUBTASKS")) return true;
  return isOwner && (permissions.has("task:work") || permissions.has("task:test"));
}

/** Own entries also after leaving the task, as long as the person can open it. */
export function canDeleteTimeEntry(permissions: Permissions, isOwn: boolean): boolean {
  return isOwn || permissions.has("task:manage");
}
