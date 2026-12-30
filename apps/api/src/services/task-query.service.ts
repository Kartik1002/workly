import {
  type DeletedTaskPage,
  type ListTasksQuery,
  type PageQuery,
  type Task,
  TASK_STATUS_KEYS,
  type TaskBoard,
  type TaskBoardQuery,
  type TaskDetails,
  type TaskPage,
  type TaskStatusKey,
  UNASSIGNED,
} from "@workly/shared";

import { prisma } from "../database/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import { allowedTaskActions, allowedTaskStatuses, canSetSubtaskStatus, type TaskFacts } from "../policies/task-policy.js";
import type { Actor } from "../types/actor.js";
import { toDateOnly } from "../utils/dates.js";
import { PERSON_FIELDS, toPerson } from "../utils/person.js";
import { escapeLike } from "../utils/prisma-errors.js";
import { notFound, reachableProjects } from "./authorization.service.js";
import { ORIGINAL_DEADLINE } from "./projects.service.js";
import { currentProjects } from "./work.service.js";

/** Reading tasks: list, board, details and trash. Changes are in tasks.service.ts and subtasks.service.ts. */

/** Task numbers are 32-bit integers in the database. */
const MAX_TASK_NUMBER = 2 ** 31 - 1;
const MEMBER = { select: { user: { select: PERSON_FIELDS } } };

const TASK_FIELDS = {
  id: true,
  number: true,
  title: true,
  type: true,
  status: true,
  priority: true,
  dueDate: true,
  createdAt: true,
  project: { select: { id: true, key: true, name: true, archivedAt: true } },
  assignee: MEMBER,
  reviewer: MEMBER,
  collaborators: { select: { member: MEMBER }, orderBy: [{ createdAt: "asc" }, { userId: "asc" }] },
  subtasks: { select: { status: true } },
} satisfies Prisma.TaskSelect;

type TaskRow = Prisma.TaskGetPayload<{ select: typeof TASK_FIELDS }>;

function factsOf(actor: Actor, task: Pick<TaskRow, "status" | "assignee" | "reviewer" | "collaborators">): TaskFacts {
  return {
    status: task.status,
    isOwn:
      task.assignee?.user.id === actor.userId || task.collaborators.some(({ member }) => member.user.id === actor.userId),
    isReviewer: task.reviewer?.user.id === actor.userId,
  };
}

function toTask(actor: Actor, task: TaskRow): Task {
  const { id, number, title, type, status, priority, project, assignee, reviewer, collaborators, subtasks } = task;
  const isArchived = project.archivedAt !== null;
  const facts = factsOf(actor, task);
  return {
    id,
    key: `${project.key}-${number}`,
    title,
    type,
    status,
    priority,
    project: { id: project.id, key: project.key, name: project.name, isArchived },
    assignee: assignee && toPerson(actor, assignee.user),
    collaborators: collaborators.map(({ member }) => toPerson(actor, member.user)),
    reviewer: reviewer && toPerson(actor, reviewer.user),
    dueDate: task.dueDate && toDateOnly(task.dueDate),
    createdAt: task.createdAt.toISOString(),
    subtaskCount: subtasks.length,
    completedSubtaskCount: subtasks.filter((subtask) => subtask.status === "COMPLETED").length,
    access: {
      actions: isArchived ? [] : allowedTaskActions(actor.permissions, facts),
      statuses: isArchived ? [] : allowedTaskStatuses(actor.permissions, facts),
    },
  };
}

/** Tasks that someone is assigned to, helps with or reviews. */
export function involving(userId: string): Prisma.TaskWhereInput {
  return { OR: [{ assigneeId: userId }, { reviewerId: userId }, { collaborators: { some: { userId } } }] };
}

/** The first few tasks for a dashboard. `where` must already be limited to what the person can reach. */
export async function findTasks(
  actor: Actor,
  where: Prisma.TaskWhereInput,
  orderBy: Prisma.TaskOrderByWithRelationInput[],
  take: number,
): Promise<Task[]> {
  const tasks = await prisma.task.findMany({ relationLoadStrategy: "join", where, select: TASK_FIELDS, orderBy, take });
  return tasks.map((task) => toTask(actor, task));
}

/** Matches part of the title. "ATL-12" also finds that task, and "12" that number in any project. */
function searchFilter(search: string): Prisma.TaskWhereInput {
  const [, key, digits] = /^(?:([a-z][a-z0-9]*)-)?(\d+)$/i.exec(search) ?? [];
  const number = Number(digits);
  return {
    OR: [
      { title: { contains: escapeLike(search), mode: "insensitive" } },
      ...(number <= MAX_TASK_NUMBER ? [{ number, ...(key ? { project: { key: key.toUpperCase() } } : {}) }] : []),
    ],
  };
}

type TaskFilters = Omit<TaskBoardQuery, "limit"> & { status?: TaskStatusKey | undefined };

/** Every task query starts here. Archived projects are left out, unless the list is about that one project. */
function taskFilter(actor: Actor, filters: TaskFilters): Prisma.TaskWhereInput {
  const { search, type, priority, status, projectId, assigneeId, mine, dueFrom, dueTo } = filters;
  return {
    AND: [
      { deletedAt: null, project: projectId ? { AND: [{ id: projectId }, reachableProjects(actor)] } : currentProjects(actor) },
      {
        ...(type ? { type } : {}),
        ...(priority ? { priority } : {}),
        ...(status ? { status } : {}),
        ...(assigneeId ? { assigneeId: assigneeId === UNASSIGNED ? null : assigneeId } : {}),
        ...(dueFrom || dueTo
          ? { dueDate: { ...(dueFrom ? { gte: new Date(dueFrom) } : {}), ...(dueTo ? { lte: new Date(dueTo) } : {}) } }
          : {}),
      },
      mine ? involving(actor.userId) : {},
      search ? searchFilter(search) : {},
    ],
  };
}

export async function listTasks(actor: Actor, query: ListTasksQuery): Promise<TaskPage> {
  const { sortBy, sortDirection, page, pageSize } = query;
  const where = taskFilter(actor, query);
  const orderBy: Prisma.TaskOrderByWithRelationInput =
    sortBy === "project"
      ? { project: { name: sortDirection } }
      : sortBy === "dueDate"
        ? { dueDate: { sort: sortDirection, nulls: "last" } }
        : { [sortBy]: sortDirection };

  const [tasks, total] = await Promise.all([
    prisma.task.findMany({
      relationLoadStrategy: "join",
      where,
      select: TASK_FIELDS,
      orderBy: [orderBy, { id: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.task.count({ where }),
  ]);
  return { items: tasks.map((task) => toTask(actor, task)), total, page, pageSize };
}

/** The first cards of every column with the column's full count, so a long column cannot slow down the board. */
export async function getTaskBoard(actor: Actor, { limit, ...filters }: TaskBoardQuery): Promise<TaskBoard> {
  const where = taskFilter(actor, filters);
  const counts = await prisma.task.groupBy({ by: ["status"], where, _count: true });
  const totals = new Map(counts.map((group) => [group.status, group._count]));

  return Promise.all(
    TASK_STATUS_KEYS.map(async (status) => {
      const total = totals.get(status) ?? 0;
      if (total === 0) return { status, total, tasks: [] };
      const tasks = await prisma.task.findMany({
        relationLoadStrategy: "join",
        where: { AND: [where, { status }] },
        select: TASK_FIELDS,
        orderBy:
          status === "COMPLETED"
            ? [{ completedAt: "desc" }, { id: "asc" }]
            : [{ priority: "asc" }, { dueDate: { sort: "asc", nulls: "last" } }, { id: "asc" }],
        take: limit,
      });
      return { status, total, tasks: tasks.map((task) => toTask(actor, task)) };
    }),
  );
}

export async function getTask(actor: Actor, taskId: string): Promise<TaskDetails> {
  const namedItem = { select: { id: true, name: true } };
  const task = await prisma.task.findFirst({
    relationLoadStrategy: "join",
    where: { id: taskId, deletedAt: null, project: reachableProjects(actor) },
    select: {
      ...TASK_FIELDS,
      description: true,
      startDate: true,
      completedAt: true,
      estimateMinutes: true,
      updatedAt: true,
      milestone: namedItem,
      feature: { select: { id: true, name: true, milestone: namedItem } },
      createdBy: { select: PERSON_FIELDS },
      updatedBy: { select: PERSON_FIELDS },
      deadlineChanges: ORIGINAL_DEADLINE,
      subtasks: {
        select: { id: true, title: true, status: true, owner: MEMBER },
        orderBy: [{ position: "asc" }, { id: "asc" }],
      },
    },
  });
  if (!task) throw notFound("Task");

  const { feature, milestone, startDate, completedAt, deadlineChanges, subtasks } = task;
  const summary = toTask(actor, task);
  const facts = factsOf(actor, task);
  const originalDueDate = deadlineChanges[0]?.newDate ?? task.dueDate;
  return {
    ...summary,
    description: task.description,
    feature: feature && { id: feature.id, name: feature.name },
    milestone: feature ? feature.milestone : milestone,
    startDate: startDate && toDateOnly(startDate),
    originalDueDate: originalDueDate && toDateOnly(originalDueDate),
    completedAt: completedAt?.toISOString() ?? null,
    estimateMinutes: task.estimateMinutes,
    createdBy: toPerson(actor, task.createdBy),
    updatedBy: toPerson(actor, task.updatedBy),
    updatedAt: task.updatedAt.toISOString(),
    subtasks: subtasks.map(({ owner, ...subtask }) => ({
      ...subtask,
      owner: owner && toPerson(actor, owner.user),
      canSetStatus:
        !summary.project.isArchived && canSetSubtaskStatus(actor.permissions, facts, owner?.user.id === actor.userId),
    })),
  };
}

/** Newest first. The route requires `task:delete`. */
export async function listDeletedTasks(actor: Actor, { page, pageSize }: PageQuery): Promise<DeletedTaskPage> {
  const where = { deletedAt: { not: null }, project: currentProjects(actor) } satisfies Prisma.TaskWhereInput;
  const [tasks, total] = await Promise.all([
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
  return {
    items: tasks.flatMap(({ number, project, deletedAt, deletedBy, ...task }) =>
      // The filter guarantees a date. This only satisfies the types.
      deletedAt
        ? [
            {
              ...task,
              key: `${project.key}-${number}`,
              project: { id: project.id, name: project.name },
              deletedBy: deletedBy && toPerson(actor, deletedBy),
              deletedAt: deletedAt.toISOString(),
            },
          ]
        : [],
    ),
    total,
    page,
    pageSize,
  };
}
