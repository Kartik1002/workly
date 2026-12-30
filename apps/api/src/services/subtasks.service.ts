import { type CreateSubtaskInput, MAX_SUBTASKS, type TaskDetails, type UpdateSubtaskInput } from "@workly/shared";

import type { ActivityAction } from "../generated/prisma/enums.js";
import { canActOnTask, canSetSubtaskStatus } from "../policies/task-policy.js";
import type { Actor } from "../types/actor.js";
import { authorizeTask, forbidden, notFound } from "./authorization.service.js";
import { conflict } from "./project-change.service.js";
import { getTask } from "./task-query.service.js";
import { changeTask, findTeamNames, recordTaskActivity } from "./tasks.service.js";

/** The steps of a task. Each change returns the whole task, because its counts change as well. */

export async function createSubtask(actor: Actor, taskId: string, { title, ownerId = null }: CreateSubtaskInput): Promise<TaskDetails> {
  await changeTask(actor, taskId, async (tx, projectId) => {
    await authorizeTask(actor, taskId, "MANAGE_SUBTASKS", tx);
    const { _count: count, _max: max } = await tx.subtask.aggregate({ where: { taskId }, _count: true, _max: { position: true } });
    if (count >= MAX_SUBTASKS) throw conflict(`A task can have at most ${MAX_SUBTASKS} subtasks`);
    await findTeamNames(tx, projectId, [{ path: "ownerId", userId: ownerId }]);
    await tx.subtask.create({
      data: {
        taskId,
        projectId,
        title,
        ownerId,
        position: (max.position ?? -1) + 1,
        createdById: actor.userId,
        updatedById: actor.userId,
      },
    });
    await recordTaskActivity(tx, actor, projectId, taskId, [{ action: "SUBTASK_ADDED", detail: title }]);
  });
  return getTask(actor, taskId);
}

export async function updateSubtask(
  actor: Actor,
  taskId: string,
  subtaskId: string,
  input: UpdateSubtaskInput,
): Promise<TaskDetails> {
  await changeTask(actor, taskId, async (tx, projectId) => {
    const facts = await authorizeTask(actor, taskId, undefined, tx);
    const current = await tx.subtask.findFirst({ where: { id: subtaskId, taskId } });
    if (!current) throw notFound("Subtask");
    const isAllowed =
      input.title === undefined && input.ownerId === undefined
        ? canSetSubtaskStatus(actor.permissions, facts, current.ownerId === actor.userId)
        : canActOnTask(actor.permissions, facts, "MANAGE_SUBTASKS");
    if (!isAllowed) throw forbidden();

    const { title = current.title, status = current.status } = input;
    const ownerId = input.ownerId === undefined ? current.ownerId : input.ownerId;
    if (ownerId !== current.ownerId) await findTeamNames(tx, projectId, [{ path: "ownerId", userId: ownerId }]);
    if (title === current.title && status === current.status && ownerId === current.ownerId) return;

    await tx.subtask.update({ where: { id: subtaskId }, data: { title, status, ownerId, updatedById: actor.userId } });
    let action: ActivityAction = "SUBTASK_UPDATED";
    if (status !== current.status && status === "COMPLETED") action = "SUBTASK_COMPLETED";
    else if (status !== current.status && current.status === "COMPLETED") action = "SUBTASK_REOPENED";
    await recordTaskActivity(tx, actor, projectId, taskId, [{ action, detail: title }]);
  });
  return getTask(actor, taskId);
}

export async function deleteSubtask(actor: Actor, taskId: string, subtaskId: string): Promise<TaskDetails> {
  await changeTask(actor, taskId, async (tx, projectId) => {
    await authorizeTask(actor, taskId, "MANAGE_SUBTASKS", tx);
    const subtask = await tx.subtask.findFirst({ where: { id: subtaskId, taskId }, select: { title: true } });
    if (!subtask) throw notFound("Subtask");
    await tx.subtask.delete({ where: { id: subtaskId } });
    await recordTaskActivity(tx, actor, projectId, taskId, [{ action: "SUBTASK_DELETED", detail: subtask.title }]);
  });
  return getTask(actor, taskId);
}
