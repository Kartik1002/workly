import { CLOSED_TASK_STATUSES, MILESTONE_REMINDER_DAYS, TASK_REMINDER_DAYS } from "@workly/shared";

import { prisma } from "../database/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import { formatDate, toDateOnly, utcToday } from "../utils/dates.js";
import { logger } from "../utils/logger.js";
import { addNotifications, type NewNotification } from "./notifications.service.js";
import { UNFINISHED_PROJECT } from "./work.service.js";

/**
 * Reminders about time, which no request causes. The job finds everything that is due and may run at any moment, also
 * twice or on several servers: the key of each reminder holds the record and its date, and the database keeps one per
 * person. A new date therefore brings a new reminder, and the same date never does.
 */

const BATCH_SIZE = 200;
const OPEN_TASK = { deletedAt: null, status: { notIn: [...CLOSED_TASK_STATUSES] } } satisfies Prisma.TaskWhereInput;
const PEOPLE = { assigneeId: true, collaborators: { select: { userId: true } } } satisfies Prisma.TaskSelect;

const workersOf = (task: { assigneeId: string | null; collaborators: { userId: string }[] }): string[] => [
  ...(task.assigneeId ? [task.assigneeId] : []),
  ...task.collaborators.map((person) => person.userId),
];

/** Reads every match in small groups, so that many companies cannot fill the memory. */
async function forEachBatch<Row extends { id: string }>(
  findAfter: (page: { take: number; orderBy: { id: "asc" }; cursor?: { id: string }; skip?: number }) => Promise<Row[]>,
  toNotification: (row: Row) => NewNotification,
): Promise<number> {
  let added = 0;
  let last: string | undefined;
  for (;;) {
    const rows = await findAfter({ take: BATCH_SIZE, orderBy: { id: "asc" }, ...(last ? { cursor: { id: last }, skip: 1 } : {}) });
    added += await addNotifications(prisma, rows.map(toNotification));
    last = rows.at(-1)?.id;
    if (rows.length < BATCH_SIZE) return added;
  }
}

/** Returns how many reminders were new. `organizationId` limits the run to one company. */
export async function sendDeadlineReminders(organizationId?: string): Promise<number> {
  const today = utcToday();
  const project: Prisma.ProjectWhereInput = {
    deletedAt: null,
    archivedAt: null,
    ...UNFINISHED_PROJECT,
    ...(organizationId ? { organizationId } : {}),
  };

  const tasks = await forEachBatch(
    (page) =>
      prisma.task.findMany({
        relationLoadStrategy: "join",
        where: { ...OPEN_TASK, dueDate: { lte: utcToday(TASK_REMINDER_DAYS) }, project },
        select: { id: true, number: true, title: true, dueDate: true, ...PEOPLE, project: { select: { id: true, key: true, managerId: true } } },
        ...page,
      }),
    ({ id, number, title, dueDate, project: { id: projectId, key, managerId }, ...people }) => {
      // The filter guarantees a date. This only satisfies the types.
      const due = dueDate ?? today;
      const isOverdue = due < today;
      const type = isOverdue ? "OVERDUE" : "DUE_SOON";
      const workers = workersOf(people);
      return {
        type,
        projectId,
        taskId: id,
        // Managers hear about late work, and about work that nobody else would hear about.
        recipientIds: isOverdue || workers.length === 0 ? [...workers, managerId] : workers,
        title: isOverdue ? `A task was due on ${formatDate(due)}` : `A task is due on ${formatDate(due)}`,
        description: `${key}-${number} ${title}`,
        dedupeKey: `${type}:${id}:${toDateOnly(due)}`,
      };
    },
  );

  const openTasks = { where: OPEN_TASK, select: PEOPLE };
  const milestones = await forEachBatch(
    (page) =>
      prisma.milestone.findMany({
        relationLoadStrategy: "join",
        where: { status: { not: "COMPLETED" }, dueDate: { gte: today, lte: utcToday(MILESTONE_REMINDER_DAYS) }, project },
        select: {
          id: true,
          name: true,
          dueDate: true,
          ownerId: true,
          tasks: openTasks,
          features: { select: { tasks: openTasks } },
          project: { select: { id: true, name: true, managerId: true } },
        },
        ...page,
      }),
    ({ id, name, dueDate, ownerId, tasks: direct, features, project: { id: projectId, name: projectName, managerId } }) => ({
      type: "MILESTONE_DUE",
      projectId,
      recipientIds: [ownerId, managerId, ...[...direct, ...features.flatMap((feature) => feature.tasks)].flatMap(workersOf)],
      title: `A milestone is due on ${formatDate(dueDate)}`,
      description: `${name} (${projectName})`,
      dedupeKey: `MILESTONE_DUE:${id}:${toDateOnly(dueDate)}`,
    }),
  );
  return tasks + milestones;
}

/** Runs now and then again after each pause. Returns a function that stops it and waits for a run in progress. */
export function scheduleReminders(intervalMinutes: number): () => Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  let isStopped = false;

  const run = async (): Promise<void> => {
    try {
      const added = await sendDeadlineReminders();
      if (added > 0) logger.info({ added }, "Sent deadline reminders");
    } catch (error) {
      // The next run finds the same deadlines again, so nothing is lost.
      logger.error({ err: error }, "Deadline reminders failed");
    }
    if (isStopped) return;
    // Counted from the end of a run, so that two never overlap.
    timer = setTimeout(() => {
      current = run();
    }, intervalMinutes * 60_000);
    timer.unref();
  };
  let current = run();

  return () => {
    isStopped = true;
    clearTimeout(timer);
    return current;
  };
}
