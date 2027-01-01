// "Blocked by": tasks that must be finished before another one.

import { CLOSED_TASK_STATUSES, MAX_BLOCKERS, type TaskDetails } from "@workly/shared";

import type { Db } from "../database/prisma.js";
import type { TaskStatus } from "../generated/prisma/enums.js";
import type { Actor } from "../types/actor.js";
import { invalidField } from "../utils/app-error.js";
import { authorizeTask, notFound, OPEN_BLOCKER } from "./authorization.service.js";
import { conflict, recordActivity } from "./project-change.service.js";
import { notifyCanContinue } from "./task-notifications.service.js";
import { getTask } from "./task-query.service.js";
import { changeTask } from "./tasks.service.js";

const CLOSED: readonly TaskStatus[] = CLOSED_TASK_STATUSES;
const REFERENCE = { number: true, title: true, project: { select: { key: true } } };

const referenceOf = (task: { number: number; project: { key: string } }) => `${task.project.key}-${task.number}`;
const nameOf = (task: { number: number; title: string; project: { key: string } }) => `${referenceOf(task)} ${task.title}`;

/**
 * Whether `blockerId` itself waits for `taskId`, directly or through others. Then neither could ever be finished. Tasks in
 * the trash count, because they can come back. The project is locked, so no other link can appear meanwhile.
 */
async function wouldLoop(tx: Db, taskId: string, blockerId: string): Promise<boolean> {
  const [found] = await tx.$queryRaw<{ loops: boolean }[]>`
    WITH RECURSIVE waits_for AS (
      SELECT ${blockerId}::uuid AS id
      UNION
      SELECT d.blocker_id FROM task_dependencies d JOIN waits_for w ON d.task_id = w.id
    )
    SELECT EXISTS (SELECT 1 FROM waits_for WHERE id = ${taskId}::uuid) AS loops`;
  return found?.loops ?? false;
}

export async function addBlocker(actor: Actor, taskId: string, blockerId: string): Promise<TaskDetails> {
  await changeTask(actor, taskId, async (tx, projectId) => {
    const facts = await authorizeTask(actor, taskId, "EDIT", tx);
    if (blockerId === taskId) throw invalidField("blockerId", "A task cannot block itself");
    const blocker = await tx.task.findFirst({ where: { id: blockerId, projectId, deletedAt: null }, select: { status: true, ...REFERENCE } });
    if (!blocker) throw invalidField("blockerId", "Choose a task from this project");
    if (CLOSED.includes(facts.status)) throw conflict("This task is already finished");
    if (CLOSED.includes(blocker.status)) throw conflict(`${referenceOf(blocker)} is already finished, so it blocks nothing`, "blockerId");
    if (await tx.taskDependency.count({ where: { taskId, blockerId } })) throw conflict(`${referenceOf(blocker)} already blocks this task`, "blockerId");
    if (await wouldLoop(tx, taskId, blockerId)) throw conflict(`${referenceOf(blocker)} is itself waiting for this task`, "blockerId");
    if ((await tx.taskDependency.count({ where: { taskId } })) >= MAX_BLOCKERS) throw conflict(`At most ${MAX_BLOCKERS} tasks can block a task`);
    await tx.taskDependency.create({ data: { taskId, blockerId, projectId, createdById: actor.userId } });
    await recordActivity(tx, actor, { projectId, taskId }, [{ action: "BLOCKER_ADDED", detail: nameOf(blocker) }]);
  });
  return getTask(actor, taskId);
}

export async function removeBlocker(actor: Actor, taskId: string, blockerId: string): Promise<TaskDetails> {
  await changeTask(actor, taskId, async (tx, projectId) => {
    await authorizeTask(actor, taskId, "EDIT", tx);
    const key = { taskId_blockerId: { taskId, blockerId } };
    const link = await tx.taskDependency.findUnique({ where: key, select: { blocker: { select: REFERENCE } } });
    if (!link) throw notFound("Blocker");
    await tx.taskDependency.delete({ where: key });
    await recordActivity(tx, actor, { projectId, taskId }, [{ action: "BLOCKER_REMOVED", detail: nameOf(link.blocker) }]);
  });
  return getTask(actor, taskId);
}

/** Says which tasks are in the way. */
export async function assertNotBlocked(tx: Db, taskId: string): Promise<void> {
  const links = await tx.taskDependency.findMany({
    where: { taskId, ...OPEN_BLOCKER },
    select: { blocker: { select: REFERENCE } },
    orderBy: { createdAt: "asc" },
  });
  if (links.length > 0) throw conflict(`Finish ${links.map(({ blocker }) => referenceOf(blocker)).join(", ")} first`, "status");
}

/** Tells the people of each open task that waited only for this one. Call it after this one was finished. */
export async function notifyUnblocked(tx: Db, actor: Actor, blockerId: string): Promise<void> {
  const free = await tx.task.findMany({
    where: { deletedAt: null, status: { notIn: [...CLOSED] }, blockers: { some: { blockerId }, none: OPEN_BLOCKER } },
    select: { id: true },
  });
  if (free.length > 0) await notifyCanContinue(tx, actor, free.map(({ id }) => id));
}
