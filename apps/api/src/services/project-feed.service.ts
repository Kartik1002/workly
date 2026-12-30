import {
  CLOSED_PROJECT_STATUSES,
  CLOSED_TASK_STATUSES,
  type DeadlineChangePage,
  type PageQuery,
  type ProjectActivity,
  type ProjectActivityPage,
  type ProjectDeadline,
} from "@workly/shared";

import { prisma } from "../database/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { Actor } from "../types/actor.js";
import { describeActivity, readChange } from "../utils/activity-text.js";
import { toDateOnly } from "../utils/dates.js";
import { PERSON_FIELDS, toPerson } from "../utils/person.js";
import { authorizeProject, authorizeTask } from "./authorization.service.js";

/** Read-only lists about one project: upcoming deadlines, deadline changes and activity. */

const DEADLINES_SHOWN = 10;
/** Unfinished work with a date, overdue first. Empty once the project is closed or archived. */
export async function listProjectDeadlines(actor: Actor, projectId: string): Promise<ProjectDeadline[]> {
  await authorizeProject(actor, projectId);
  const project = await prisma.project.findUniqueOrThrow({
    relationLoadStrategy: "join",
    where: { id: projectId },
    select: { id: true, name: true, status: true, endDate: true, archivedAt: true, manager: { select: PERSON_FIELDS } },
  });
  const closed: readonly string[] = CLOSED_PROJECT_STATUSES;
  if (project.archivedAt || closed.includes(project.status)) return [];

  const owner = { select: { user: { select: PERSON_FIELDS } } };
  const [milestones, tasks] = await Promise.all([
    prisma.milestone.findMany({
      relationLoadStrategy: "join",
      where: { projectId, status: { not: "COMPLETED" } },
      select: { id: true, name: true, dueDate: true, owner },
      orderBy: { dueDate: "asc" },
      take: DEADLINES_SHOWN,
    }),
    prisma.task.findMany({
      relationLoadStrategy: "join",
      where: { projectId, deletedAt: null, status: { notIn: [...CLOSED_TASK_STATUSES] }, dueDate: { not: null } },
      select: { id: true, title: true, dueDate: true, assignee: owner },
      orderBy: { dueDate: "asc" },
      take: DEADLINES_SHOWN,
    }),
  ]);

  const deadlines: ProjectDeadline[] = [
    { type: "PROJECT", id: project.id, name: project.name, dueDate: toDateOnly(project.endDate), owner: toPerson(actor, project.manager) },
    ...milestones.map((item) => ({
      type: "MILESTONE" as const,
      id: item.id,
      name: item.name,
      dueDate: toDateOnly(item.dueDate),
      owner: item.owner && toPerson(actor, item.owner.user),
    })),
    ...tasks.flatMap(({ id, title, dueDate, assignee }) =>
      dueDate
        ? [{ type: "TASK" as const, id, name: title, dueDate: toDateOnly(dueDate), owner: assignee && toPerson(actor, assignee.user) }]
        : [],
    ),
  ];
  return deadlines.sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, DEADLINES_SHOWN);
}

/** Dates of the project, its milestones and its live tasks, newest change first. */
export async function listDeadlineChanges(
  actor: Actor,
  projectId: string,
  { page, pageSize }: PageQuery,
): Promise<DeadlineChangePage> {
  await authorizeProject(actor, projectId);
  const where: Prisma.DeadlineChangeHistoryWhereInput = {
    OR: [{ projectId }, { milestone: { projectId } }, { task: { projectId, deletedAt: null } }],
  };
  const [changes, total] = await Promise.all([
    prisma.deadlineChangeHistory.findMany({
      relationLoadStrategy: "join",
      where,
      select: {
        id: true,
        kind: true,
        previousDate: true,
        newDate: true,
        reason: true,
        createdAt: true,
        project: { select: { id: true, name: true } },
        milestone: { select: { id: true, name: true } },
        task: { select: { id: true, title: true } },
        changedBy: { select: PERSON_FIELDS },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.deadlineChangeHistory.count({ where }),
  ]);

  const items = changes.flatMap(({ id, kind, reason, previousDate, newDate, createdAt, changedBy, ...parents }) => {
    const { project, milestone, task } = parents;
    const target = project
      ? { type: "PROJECT" as const, ...project }
      : milestone
        ? { type: "MILESTONE" as const, ...milestone }
        : task && { type: "TASK" as const, id: task.id, name: task.title };
    // A check constraint guarantees one target. This only satisfies the types.
    if (!target) return [];
    return [
      {
        id,
        kind,
        target,
        previousDate: previousDate && toDateOnly(previousDate),
        newDate: newDate && toDateOnly(newDate),
        reason,
        changedBy: toPerson(actor, changedBy),
        changedAt: createdAt.toISOString(),
      },
    ];
  });
  return { items, total, page, pageSize };
}

/** Newest first. `where` must already be limited to what the person can reach. */
export async function listLatestActivity(actor: Actor, where: Prisma.ActivityWhereInput, take: number, skip = 0): Promise<ProjectActivity[]> {
  const events = await prisma.activity.findMany({
    relationLoadStrategy: "join",
    where,
    select: {
      id: true,
      action: true,
      detail: true,
      previous: true,
      createdAt: true,
      actor: { select: PERSON_FIELDS },
      task: { select: { id: true, number: true, title: true } },
      project: { select: { key: true } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip,
    take,
  });
  return events.map(({ actor: person, task, project, createdAt, previous, ...event }) => ({
    ...event,
    message: describeActivity({ ...event, isTask: task !== null }),
    change: readChange({ ...event, previous }),
    actor: person && toPerson(actor, person),
    task: task && { id: task.id, key: `${project.key}-${task.number}`, title: task.title },
    createdAt: createdAt.toISOString(),
  }));
}

async function listActivity(
  actor: Actor,
  where: Prisma.ActivityWhereInput,
  { page, pageSize }: PageQuery,
): Promise<ProjectActivityPage> {
  const [items, total] = await Promise.all([
    listLatestActivity(actor, where, pageSize, (page - 1) * pageSize),
    prisma.activity.count({ where }),
  ]);
  return { items, total, page, pageSize };
}

export async function listProjectActivity(actor: Actor, projectId: string, query: PageQuery): Promise<ProjectActivityPage> {
  await authorizeProject(actor, projectId);
  return listActivity(actor, { projectId }, query);
}

export async function listTaskActivity(actor: Actor, taskId: string, query: PageQuery): Promise<ProjectActivityPage> {
  await authorizeTask(actor, taskId);
  return listActivity(actor, { taskId }, query);
}
