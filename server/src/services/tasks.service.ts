// Creates, changes, deletes and restores tasks. All changes go through changeTask.

import { CLOSED_TASK_STATUSES, type CreateTaskInput, type TaskAction, type TaskDetails, type UpdateTaskInput } from "@workly/shared";

import { type Db, prisma } from "../database/prisma.js";
import type { TaskStatus } from "../generated/prisma/enums.js";
import { allowedTaskStatuses, canActOnTask } from "../policies/task-policy.js";
import type { Actor } from "../types/actor.js";
import { invalidField } from "../utils/app-error.js";
import { toDateOnly } from "../utils/dates.js";
import {
  authorizeTask,
  authorizeTaskCreation,
  authorizeTaskRestore,
  forbidden,
  notFound,
  reachableProjects,
} from "./authorization.service.js";
import { assertDemoDeletionAllowed } from "./demo-limits.service.js";
import { type ActivityEvent, changeProject, conflict, recordActivity } from "./project-change.service.js";
import { assertNotBlocked, notifyUnblocked } from "./task-dependencies.service.js";
import { notifyTaskChange } from "./task-notifications.service.js";
import { getTask } from "./task-query.service.js";

const CLOSED: readonly TaskStatus[] = CLOSED_TASK_STATUSES;

/** Finishing a task and starting it again get their own events, because those are what people look for. */
function statusEvent(from: TaskStatus, to: TaskStatus): ActivityEvent {
  const action = to === "COMPLETED" ? "COMPLETED" : CLOSED.includes(from) && !CLOSED.includes(to) ? "REOPENED" : "STATUS_CHANGED";
  return { action, detail: to, previous: from };
}

/**
 * Every change to a task goes through here. It locks the task's project, like every other change in that project, so
 * nobody can leave the team while work is being given to them. The change itself must check what the person may do.
 */
export async function changeTask(
  actor: Actor,
  taskId: string,
  change: (tx: Db, projectId: string) => Promise<void>,
  { isDeleted = false } = {},
): Promise<void> {
  const task = await prisma.task.findFirst({
    where: { id: taskId, deletedAt: isDeleted ? { not: null } : null, project: reachableProjects(actor) },
    select: { projectId: true },
  });
  if (!task) throw notFound("Task");
  await changeProject(actor, task.projectId, undefined, (tx) => change(tx, task.projectId));
}

/** Work can only go to active people who are in the project now. Returns their names. */
export async function findTeamNames(
  tx: Db,
  projectId: string,
  people: { path: string; userId: string | null | undefined }[],
): Promise<(userId: string) => string> {
  const ids = people.flatMap(({ userId }) => userId ?? []);
  const members = await tx.projectMember.findMany({
    where: { projectId, userId: { in: ids }, leftAt: null, user: { deactivatedAt: null } },
    select: { userId: true, user: { select: { name: true } } },
  });
  const names = new Map(members.map((member) => [member.userId, member.user.name]));
  for (const { path, userId } of people) {
    if (userId && !names.has(userId)) throw invalidField(path, "Choose an active member of this project");
  }
  return (userId) => names.get(userId) ?? "";
}

function assertDateOrder(startDate: Date | null, dueDate: Date | null): void {
  if (startDate && dueDate && dueDate < startDate) throw invalidField("dueDate", "The due date must be on or after the start date");
}

function assertAssigneeForStatus(status: TaskStatus, assigneeId: string | null): void {
  if (status === "ASSIGNED" && !assigneeId) throw conflict("Choose an assignee before setting the status to Assigned", "assigneeId");
}

function assertNotBoth(assigneeId: string | null, collaboratorIds: string[]): void {
  if (assigneeId && collaboratorIds.includes(assigneeId)) {
    throw invalidField("collaboratorIds", "The assignee cannot also be a collaborator");
  }
}

interface Placement {
  featureId: string | null;
  milestoneId: string | null;
}

/** A task has a feature or a milestone of its own. Choosing one replaces the other. */
async function resolvePlacement(
  tx: Db,
  projectId: string,
  input: Pick<UpdateTaskInput, "featureId" | "milestoneId">,
  current: Placement = { featureId: null, milestoneId: null },
): Promise<Placement> {
  const { featureId, milestoneId } = input;
  if (featureId && milestoneId) throw invalidField("milestoneId", "The milestone comes from the feature. Choose only one of them");
  if (featureId && !(await tx.feature.count({ where: { id: featureId, projectId } }))) {
    throw invalidField("featureId", "This feature is not in the project");
  }
  if (milestoneId && !(await tx.milestone.count({ where: { id: milestoneId, projectId } }))) {
    throw invalidField("milestoneId", "This milestone is not in the project");
  }
  if (featureId) return { featureId, milestoneId: null };
  if (milestoneId) return { featureId: null, milestoneId };
  return {
    featureId: featureId === undefined ? current.featureId : null,
    milestoneId: milestoneId === undefined ? current.milestoneId : null,
  };
}

const toDate = (date: string | null | undefined): Date | null => (date ? new Date(date) : null);

// ---------- Create ----------

/** People who may only report bugs describe the problem. Planning it is for those who create tasks. */
function assertMayCreate(actor: Actor, input: CreateTaskInput): void {
  const { permissions } = actor;
  if (!permissions.has("task:create")) {
    if (input.type !== "BUG") throw forbidden("You can only create tasks of the type Bug.");
    const isPlanned = input.status !== undefined || input.startDate || input.dueDate || input.estimateMinutes;
    if (isPlanned) throw forbidden("You cannot set the status, dates or estimate of a bug report.");
  }
  if ((input.assigneeId || input.reviewerId || input.collaboratorIds?.length) && !permissions.has("task:assign")) {
    throw forbidden("You cannot choose who works on a task.");
  }
}

export async function createTask(actor: Actor, input: CreateTaskInput): Promise<TaskDetails> {
  const { projectId, title, assigneeId = null, reviewerId = null, collaboratorIds = [] } = input;
  const status = input.status ?? (assigneeId ? "ASSIGNED" : "BACKLOG");
  const startDate = toDate(input.startDate);
  const dueDate = toDate(input.dueDate);

  const id = await changeProject(actor, projectId, undefined, async (tx) => {
    await authorizeTaskCreation(actor, projectId, tx);
    assertMayCreate(actor, input);
    assertDateOrder(startDate, dueDate);
    assertAssigneeForStatus(status, assigneeId);
    assertNotBoth(assigneeId, collaboratorIds);
    const nameOf = await findTeamNames(tx, projectId, [
      { path: "assigneeId", userId: assigneeId },
      { path: "reviewerId", userId: reviewerId },
      ...collaboratorIds.map((userId) => ({ path: "collaboratorIds", userId })),
    ]);
    const placement = await resolvePlacement(tx, projectId, input);

    // The project is locked, so two new tasks cannot get the same number.
    const { nextTaskNumber } = await tx.project.update({
      where: { id: projectId },
      data: { nextTaskNumber: { increment: 1 } },
      select: { nextTaskNumber: true },
    });
    const task = await tx.task.create({
      data: {
        projectId,
        number: nextTaskNumber - 1,
        title,
        description: input.description ?? "",
        type: input.type ?? "TASK",
        priority: input.priority ?? "MEDIUM",
        status,
        assigneeId,
        reviewerId,
        startDate,
        dueDate,
        completedAt: status === "COMPLETED" ? new Date() : null,
        estimateMinutes: input.estimateMinutes ?? null,
        ...placement,
        createdById: actor.userId,
        updatedById: actor.userId,
      },
      select: { id: true },
    });
    const taskId = task.id;
    await tx.taskCollaborator.createMany({ data: collaboratorIds.map((userId) => ({ taskId, projectId, userId })) });
    await tx.taskStatusHistory.create({ data: { taskId, toStatus: status, changedById: actor.userId } });
    if (dueDate) await tx.deadlineChangeHistory.create({ data: { taskId, newDate: dueDate, changedById: actor.userId } });
    await recordActivity(tx, actor, { projectId, taskId }, [
      { action: "CREATED" },
      ...(assigneeId ? [{ action: "ASSIGNEE_CHANGED" as const, detail: nameOf(assigneeId) }] : []),
      ...(reviewerId ? [{ action: "REVIEWER_CHANGED" as const, detail: nameOf(reviewerId) }] : []),
      ...collaboratorIds.map((userId) => ({ action: "COLLABORATOR_ADDED" as const, detail: nameOf(userId) })),
    ]);
    await notifyTaskChange(tx, actor, taskId, { assigneeId, reviewerId, collaboratorIds });
    return taskId;
  });
  return getTask(actor, id);
}

// ---------- Update ----------

const PERSON_NAME = { select: { user: { select: { name: true } } } };

const ACTION_FOR_FIELD: Partial<Record<keyof UpdateTaskInput, TaskAction>> = {
  title: "EDIT",
  description: "EDIT",
  type: "EDIT",
  priority: "EDIT",
  featureId: "EDIT",
  milestoneId: "EDIT",
  startDate: "EDIT",
  estimateMinutes: "EDIT",
  assigneeId: "ASSIGN",
  collaboratorIds: "ASSIGN",
  reviewerId: "ASSIGN",
  dueDate: "SET_DEADLINE",
};

export async function updateTask(actor: Actor, taskId: string, input: UpdateTaskInput): Promise<TaskDetails> {
  await changeTask(actor, taskId, async (tx, projectId) => {
    const facts = await authorizeTask(actor, taskId, undefined, tx);
    for (const field of Object.keys(input) as (keyof UpdateTaskInput)[]) {
      const action = ACTION_FOR_FIELD[field];
      if (action && !canActOnTask(actor.permissions, facts, action)) throw forbidden();
    }
    if (input.status && input.status !== facts.status) {
      if (!allowedTaskStatuses(actor.permissions, { ...facts, isBlocked: false }).includes(input.status)) {
        throw forbidden("You cannot move this task to that status.");
      }
      if (input.status === "COMPLETED") await assertNotBlocked(tx, taskId);
    }

    const { collaborators, assignee, reviewer, ...current } = await tx.task.findUniqueOrThrow({
      where: { id: taskId },
      include: { assignee: PERSON_NAME, reviewer: PERSON_NAME, collaborators: { select: { userId: true, member: PERSON_NAME } } },
    });
    const events: ActivityEvent[] = [];

    // ---------- People ----------
    const assigneeId = input.assigneeId === undefined ? current.assigneeId : input.assigneeId;
    const reviewerId = input.reviewerId === undefined ? current.reviewerId : input.reviewerId;
    const before = new Map(collaborators.map(({ userId, member }) => [userId, member.user.name]));
    // A collaborator who becomes the assignee stops being a collaborator.
    const collaboratorIds = input.collaboratorIds ?? [...before.keys()].filter((id) => id !== assigneeId);
    assertNotBoth(assigneeId, collaboratorIds);
    const added = collaboratorIds.filter((id) => !before.has(id));
    const removed = [...before.keys()].filter((id) => !collaboratorIds.includes(id));
    // Only new people are checked: a colleague who was deactivated must not block other edits.
    const nameOf = await findTeamNames(tx, projectId, [
      { path: "assigneeId", userId: assigneeId === current.assigneeId ? null : assigneeId },
      { path: "reviewerId", userId: reviewerId === current.reviewerId ? null : reviewerId },
      ...added.map((userId) => ({ path: "collaboratorIds", userId })),
    ]);
    await tx.taskCollaborator.deleteMany({ where: { taskId, userId: { in: removed } } });
    await tx.taskCollaborator.createMany({ data: added.map((userId) => ({ taskId, projectId, userId })) });
    if (assigneeId !== current.assigneeId) {
      events.push({ action: "ASSIGNEE_CHANGED", detail: assigneeId && nameOf(assigneeId), previous: assignee?.user.name ?? null });
    }
    if (reviewerId !== current.reviewerId) {
      events.push({ action: "REVIEWER_CHANGED", detail: reviewerId && nameOf(reviewerId), previous: reviewer?.user.name ?? null });
    }
    events.push(...added.map((id) => ({ action: "COLLABORATOR_ADDED" as const, detail: nameOf(id) })));
    events.push(...removed.map((id) => ({ action: "COLLABORATOR_REMOVED" as const, detail: before.get(id) ?? null })));

    // ---------- Status ----------
    // Without a chosen status, assigning takes a task out of the backlog and unassigning puts it back.
    let status = input.status ?? current.status;
    if (!input.status && status === "BACKLOG" && assigneeId && !current.assigneeId) status = "ASSIGNED";
    if (!input.status && status === "ASSIGNED" && !assigneeId) status = "BACKLOG";
    assertAssigneeForStatus(status, assigneeId);
    const moved = status === current.status ? null : statusEvent(current.status, status);
    if (moved) {
      await tx.taskStatusHistory.create({
        data: { taskId, fromStatus: current.status, toStatus: status, changedById: actor.userId },
      });
      events.push(moved);
    }

    // ---------- Dates ----------
    const startDate = input.startDate === undefined ? current.startDate : toDate(input.startDate);
    const dueDate = input.dueDate === undefined ? current.dueDate : toDate(input.dueDate);
    assertDateOrder(startDate, dueDate);
    const isDueDateNew = dueDate?.getTime() !== current.dueDate?.getTime();
    if (isDueDateNew) {
      await tx.deadlineChangeHistory.create({
        data: { taskId, previousDate: current.dueDate, newDate: dueDate, reason: input.reason ?? null, changedById: actor.userId },
      });
      events.push({
        action: "DUE_DATE_CHANGED",
        detail: dueDate && toDateOnly(dueDate),
        previous: current.dueDate && toDateOnly(current.dueDate),
      });
    }

    // ---------- Everything else ----------
    const priority = input.priority ?? current.priority;
    if (priority !== current.priority) events.push({ action: "PRIORITY_CHANGED", detail: priority, previous: current.priority });
    const details = {
      title: input.title ?? current.title,
      description: input.description ?? current.description,
      type: input.type ?? current.type,
      estimateMinutes: input.estimateMinutes === undefined ? current.estimateMinutes : input.estimateMinutes,
      ...(await resolvePlacement(tx, projectId, input, current)),
    };
    const isEdited =
      startDate?.getTime() !== current.startDate?.getTime() ||
      Object.entries(details).some(([field, value]) => value !== current[field as keyof typeof details]);
    if (isEdited) events.push({ action: "DETAILS_EDITED" });

    if (events.length === 0) return;
    await tx.task.update({
      where: { id: taskId },
      data: {
        ...details,
        priority,
        status,
        assigneeId,
        reviewerId,
        startDate,
        dueDate,
        completedAt: status === "COMPLETED" ? (current.completedAt ?? new Date()) : null,
        updatedById: actor.userId,
      },
    });
    await recordActivity(tx, actor, { projectId, taskId }, events);
    await notifyTaskChange(tx, actor, taskId, {
      assigneeId: assigneeId === current.assigneeId ? null : assigneeId,
      reviewerId: reviewerId === current.reviewerId ? null : reviewerId,
      collaboratorIds: added,
      dueDate: isDueDateNew ? dueDate : undefined,
      outcome: moved?.action === "COMPLETED" || moved?.action === "REOPENED" ? moved.action : undefined,
    });
    if (moved && !CLOSED.includes(current.status) && CLOSED.includes(status)) await notifyUnblocked(tx, actor, taskId);
  });
  return getTask(actor, taskId);
}

// ---------- Trash ----------

export async function deleteTask(actor: Actor, taskId: string): Promise<void> {
  await changeTask(actor, taskId, async (tx, projectId) => {
    await authorizeTask(actor, taskId, "DELETE", tx);
    await assertDemoDeletionAllowed(tx, actor, "DELETED");
    await tx.task.update({ where: { id: taskId }, data: { deletedAt: new Date(), deletedById: actor.userId } });
    await recordActivity(tx, actor, { projectId, taskId }, [{ action: "DELETED" }]);
  });
}

export async function restoreTask(actor: Actor, taskId: string): Promise<TaskDetails> {
  await changeTask(
    actor,
    taskId,
    async (tx, projectId) => {
      await authorizeTaskRestore(actor, taskId, tx);
      await tx.task.update({ where: { id: taskId }, data: { deletedAt: null, deletedById: null, updatedById: actor.userId } });
      await recordActivity(tx, actor, { projectId, taskId }, [{ action: "RESTORED" }]);
    },
    { isDeleted: true },
  );
  return getTask(actor, taskId);
}
