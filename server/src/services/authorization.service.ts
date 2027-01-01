// Decides which projects and tasks a person can reach. Every service asks here before touching a record.

import { CLOSED_TASK_STATUSES, ERROR_CODES, type Permission, type ProjectAccess, type TaskAccess, type TaskAction, type TaskStatusKey } from "@workly/shared";

import { type Db, prisma } from "../database/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import { allowedTaskActions, allowedTaskStatuses, canActOnTask, type TaskFacts } from "../policies/task-policy.js";
import type { Actor } from "../types/actor.js";
import { AppError } from "../utils/app-error.js";

/**
 * Service-level checks. Two different answers on purpose:
 * - 404 when the person may not know the record exists, so guessing IDs reveals nothing;
 * - 403 when they can see it but may not do this.
 *
 * Services that change data pass their transaction as `db`, so the check and the change see the same state.
 */

export function forbidden(message = "You do not have permission to do this."): AppError {
  return new AppError(403, ERROR_CODES.FORBIDDEN, message);
}

export function notFound(record: string): AppError {
  return new AppError(404, ERROR_CODES.NOT_FOUND, `${record} not found.`);
}

/** Filter for every project query: the person's own company, and only projects they belong to. */
export function reachableProjects(actor: Actor): Prisma.ProjectWhereInput {
  return {
    organizationId: actor.organizationId,
    deletedAt: null,
    ...(actor.permissions.has("project:read_all")
      ? {}
      : { members: { some: { userId: actor.userId, leftAt: null } } }),
  };
}

/** Requires that the person can reach the project and, optionally, holds a permission in it. */
export async function authorizeProject(
  actor: Actor,
  projectId: string,
  permission?: Permission,
  db: Db = prisma,
): Promise<void> {
  const project = await db.project.findFirst({
    where: { AND: [{ id: projectId }, reachableProjects(actor)] },
    select: { id: true },
  });
  if (!project) throw notFound("Project");
  if (permission && !actor.permissions.has(permission)) throw forbidden();
}

/** Creating a task needs its own rule: testers may, but only to report a bug. */
export async function authorizeTaskCreation(actor: Actor, projectId: string, db: Db = prisma): Promise<void> {
  await authorizeProject(actor, projectId, undefined, db);
  if (!actor.permissions.has("task:create") && !actor.permissions.has("bug:report")) throw forbidden();
}

/** Blockers that still count. Those in the trash do not, until they are restored. */
export const OPEN_BLOCKER = {
  blocker: { deletedAt: null, status: { notIn: [...CLOSED_TASK_STATUSES] } },
} satisfies Prisma.TaskDependencyWhereInput;

async function findTaskFacts(actor: Actor, taskId: string, isDeleted: boolean, db: Db): Promise<TaskFacts> {
  const task = await db.task.findFirst({
    where: { id: taskId, deletedAt: isDeleted ? { not: null } : null, project: reachableProjects(actor) },
    select: {
      status: true,
      assigneeId: true,
      reviewerId: true,
      collaborators: { where: { userId: actor.userId }, select: { userId: true } },
      _count: { select: { blockers: { where: OPEN_BLOCKER } } },
    },
  });
  if (!task) throw notFound("Task");
  return {
    status: task.status,
    isOwn: task.assigneeId === actor.userId || task.collaborators.length > 0,
    isReviewer: task.reviewerId === actor.userId,
    isBlocked: task._count.blockers > 0,
  };
}

/** Requires that the person can reach the task and, optionally, may perform an action on it. */
export async function authorizeTask(
  actor: Actor,
  taskId: string,
  action?: TaskAction,
  db: Db = prisma,
): Promise<TaskFacts> {
  const task = await findTaskFacts(actor, taskId, false, db);
  if (action && !canActOnTask(actor.permissions, task, action)) throw forbidden();
  return task;
}

export async function authorizeStatusChange(
  actor: Actor,
  taskId: string,
  to: TaskStatusKey,
  db: Db = prisma,
): Promise<TaskFacts> {
  const task = await findTaskFacts(actor, taskId, false, db);
  if (!allowedTaskStatuses(actor.permissions, task).includes(to)) throw forbidden();
  return task;
}

/** For tasks in the trash, which every other check treats as missing. */
export async function authorizeTaskRestore(actor: Actor, taskId: string, db: Db = prisma): Promise<void> {
  const task = await findTaskFacts(actor, taskId, true, db);
  if (!canActOnTask(actor.permissions, task, "DELETE")) throw forbidden();
}

/** Only for tasks that are already in the trash, so nothing can disappear for good in one step. */
export async function authorizeTaskPurge(actor: Actor, taskId: string, db: Db = prisma): Promise<void> {
  await findTaskFacts(actor, taskId, true, db);
  if (!actor.permissions.has("task:purge")) throw forbidden();
}

/** Permissions that mean something inside one project. */
function isProjectPermission(permission: Permission): boolean {
  return (
    !["project:read_all", "project:create"].includes(permission) &&
    !permission.startsWith("user:") &&
    !permission.startsWith("role:") &&
    !permission.startsWith("organization:")
  );
}

export async function getProjectAccess(actor: Actor, projectId: string): Promise<ProjectAccess> {
  await authorizeProject(actor, projectId);
  return { projectId, permissions: [...actor.permissions].filter(isProjectPermission) };
}

export async function getTaskAccess(actor: Actor, taskId: string): Promise<TaskAccess> {
  const task = await authorizeTask(actor, taskId);
  return {
    taskId,
    actions: allowedTaskActions(actor.permissions, task),
    statuses: allowedTaskStatuses(actor.permissions, task),
  };
}
