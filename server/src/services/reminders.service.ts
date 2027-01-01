// Reminds people of deadlines. Safe to run twice, because each reminder has a unique key.

import { CLOSED_TASK_STATUSES, MILESTONE_REMINDER_DAYS, TASK_REMINDER_DAYS } from "@workly/shared";

import { prisma } from "../database/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import { formatDate, toDateOnly, todayIn } from "../utils/dates.js";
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
  const timeZones = await prisma.organization.findMany({
    where: organizationId ? { id: organizationId } : {},
    distinct: ["timeZone"],
    select: { timeZone: true },
  });
  let added = 0;
  for (const { timeZone } of timeZones) added += await sendRemindersIn(timeZone, organizationId);
  return added;
}

/** For the companies in one time zone, because "today" is the same day for all of them. */
async function sendRemindersIn(timeZone: string, organizationId: string | undefined): Promise<number> {
  const today = todayIn(timeZone);
  const project: Prisma.ProjectWhereInput = {
    deletedAt: null,
    archivedAt: null,
    ...UNFINISHED_PROJECT,
    organization: { timeZone, ...(organizationId ? { id: organizationId } : {}) },
  };

  const tasks = await forEachBatch(
    (page) =>
      prisma.task.findMany({
        relationLoadStrategy: "join",
        where: { ...OPEN_TASK, dueDate: { lte: todayIn(timeZone, TASK_REMINDER_DAYS) }, project },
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
        where: { status: { not: "COMPLETED" }, dueDate: { gte: today, lte: todayIn(timeZone, MILESTONE_REMINDER_DAYS) }, project },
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
