// What happens to tasks after they were deleted, except for restoring them, which is in tasks.service.ts.

import {
  type DeletedTaskPage,
  type PageQuery,
  TRASH_RETENTION_DAYS,
  type TrashPolicy,
  trashRetentionSchema,
  type UpdateTrashPolicyInput,
} from "@workly/shared";

import { type Db, prisma } from "../database/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { Actor } from "../types/actor.js";
import { formatDate } from "../utils/dates.js";
import { logger } from "../utils/logger.js";
import { PERSON_FIELDS, toPerson } from "../utils/person.js";
import { daysLeft, trashCutoff, trashExpiry } from "../utils/trash-dates.js";
import { authorizeTaskPurge } from "./authorization.service.js";
import { queueFileDeletions, removeQueuedFiles } from "./file-deletions.service.js";
import { lockProject, recordActivity, TRANSACTION_OPTIONS } from "./project-change.service.js";
import { changeTask } from "./tasks.service.js";
import { currentProjects } from "./work.service.js";

const BATCH_SIZE = 100;

// ---------- List ----------

/** Newest first. The route requires `task:delete`. */
export async function listDeletedTasks(actor: Actor, { page, pageSize }: PageQuery): Promise<DeletedTaskPage> {
  const where = { deletedAt: { not: null }, project: currentProjects(actor) } satisfies Prisma.TaskWhereInput;
  const [organization, tasks, total] = await Promise.all([
    prisma.organization.findUniqueOrThrow({ where: { id: actor.organizationId }, select: { trashRetentionDays: true } }),
    prisma.task.findMany({
      relationLoadStrategy: "join",
      where,
      select: {
        id: true,
        number: true,
        title: true,
        status: true,
        priority: true,
        deletedAt: true,
        deletedBy: { select: PERSON_FIELDS },
        project: { select: { id: true, key: true, name: true } },
      },
      orderBy: [{ deletedAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.task.count({ where }),
  ]);
  const retentionDays = trashRetentionSchema.parse(organization.trashRetentionDays);
  return {
    items: tasks.flatMap(({ number, project, deletedAt, deletedBy, ...task }) => {
      // The filter guarantees a date. This only satisfies the types.
      if (!deletedAt) return [];
      const expiresAt = trashExpiry(deletedAt, retentionDays);
      return [
        {
          ...task,
          key: `${project.key}-${number}`,
          project: { id: project.id, name: project.name },
          deletedBy: deletedBy && toPerson(actor, deletedBy),
          deletedAt: deletedAt.toISOString(),
          expiresAt: expiresAt.toISOString(),
          daysLeft: daysLeft(expiresAt),
        },
      ];
    }),
    total,
    page,
    pageSize,
    retentionDays,
  };
}

// ---------- Permanent deletion ----------

/**
 * Deletes a task and, through the foreign keys, everything that belongs only to it: subtasks, comments, attachments,
 * notifications and its history. What stays is one event on the project. Returns the files to remove after the commit.
 */
async function purge(tx: Db, actor: Actor | null, taskId: string): Promise<string[]> {
  const task = await tx.task.findUniqueOrThrow({
    where: { id: taskId },
    select: {
      number: true,
      title: true,
      deletedAt: true,
      projectId: true,
      deletedBy: { select: { name: true } },
      project: { select: { key: true } },
      attachments: { select: { storageKey: true } },
    },
  });
  const { projectId, deletedAt, deletedBy } = task;
  const storageKeys = task.attachments.map((file) => file.storageKey);
  await queueFileDeletions(tx, storageKeys);
  await tx.task.delete({ where: { id: taskId } });
  await recordActivity(tx, actor, { projectId }, [
    {
      action: "PURGED",
      detail: `${task.project.key}-${task.number} ${task.title}`,
      previous: deletedAt && `Moved to the trash by ${deletedBy?.name ?? "someone"} on ${formatDate(deletedAt)}`,
    },
  ]);
  return storageKeys;
}

export async function purgeTask(actor: Actor, taskId: string): Promise<void> {
  let storageKeys: string[] = [];
  await changeTask(
    actor,
    taskId,
    async (tx) => {
      await authorizeTaskPurge(actor, taskId, tx);
      storageKeys = await purge(tx, actor, taskId);
    },
    { isDeleted: true },
  );
  logger.info({ taskId, userId: actor.userId, files: storageKeys.length }, "Task permanently deleted");
  await removeQueuedFiles(storageKeys);
}

/** One task per transaction, so a problem with one does not keep the others. Returns whether it was removed. */
async function purgeIfExpired(taskId: string, projectId: string): Promise<boolean> {
  try {
    return await prisma.$transaction(async (tx) => {
      // The same lock as every other change in the project. Someone may be restoring the task, or another server cleaning up.
      await tx.$queryRaw`SELECT 1 FROM projects WHERE id = ${projectId}::uuid FOR UPDATE`;
      const { organizationId, organization } = await tx.project.findUniqueOrThrow({
        where: { id: projectId },
        select: { organizationId: true, organization: { select: { trashRetentionDays: true } } },
      });
      const isExpired = await tx.task.count({ where: { id: taskId, deletedAt: { lte: trashCutoff(organization.trashRetentionDays) } } });
      if (!isExpired) return false;
      await lockProject(tx, projectId, organizationId);
      await purge(tx, null, taskId);
      return true;
    }, TRANSACTION_OPTIONS);
  } catch (error) {
    logger.error({ err: error, taskId }, "An expired task could not be removed. The next clean-up tries again");
    return false;
  }
}

/**
 * Removes every expired task, and files left over from earlier failures. May run at any moment, also on several servers.
 * `organizationId` limits the tasks to one company.
 */
export async function cleanUpTrash(organizationId?: string): Promise<{ tasks: number; files: number }> {
  let tasks = 0;
  for (const days of TRASH_RETENTION_DAYS) {
    let last: string | undefined;
    for (;;) {
      const expired = await prisma.task.findMany({
        where: {
          ...(last ? { id: { gt: last } } : {}),
          deletedAt: { lte: trashCutoff(days) },
          // Demo companies keep everything, so that what visitors delete can always be restored.
          project: { organization: { isDemo: false, trashRetentionDays: days, ...(organizationId ? { id: organizationId } : {}) } },
        },
        select: { id: true, projectId: true },
        orderBy: { id: "asc" },
        take: BATCH_SIZE,
      });
      for (const task of expired) if (await purgeIfExpired(task.id, task.projectId)) tasks += 1;
      last = expired.at(-1)?.id;
      if (expired.length < BATCH_SIZE) break;
    }
  }
  return { tasks, files: await removeQueuedFiles() };
}

// ---------- Policy ----------

export async function getTrashPolicy(actor: Actor): Promise<TrashPolicy> {
  const { organizationId } = actor;
  const [organization, ...expired] = await Promise.all([
    prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { trashRetentionDays: true, trashRetentionChangedAt: true, trashRetentionChangedBy: { select: PERSON_FIELDS } },
    }),
    ...TRASH_RETENTION_DAYS.map((days) => prisma.task.count({ where: { deletedAt: { lte: trashCutoff(days) }, project: { organizationId } } })),
  ]);
  const changedBy = organization.trashRetentionChangedBy;
  return {
    retentionDays: trashRetentionSchema.parse(organization.trashRetentionDays),
    options: TRASH_RETENTION_DAYS.map((days, index) => ({ days, expiredTasks: expired[index] ?? 0 })),
    changedBy: changedBy && toPerson(actor, changedBy),
    changedAt: organization.trashRetentionChangedAt?.toISOString() ?? null,
  };
}

/** Applies to tasks that are already in the trash as well. The route requires `organization:manage`. */
export async function updateTrashPolicy(actor: Actor, { retentionDays }: UpdateTrashPolicyInput): Promise<TrashPolicy> {
  // Saving the same value is not a change, and must not look like one.
  await prisma.organization.updateMany({
    where: { id: actor.organizationId, trashRetentionDays: { not: retentionDays } },
    data: { trashRetentionDays: retentionDays, trashRetentionChangedAt: new Date(), trashRetentionChangedById: actor.userId },
  });
  return getTrashPolicy(actor);
}
