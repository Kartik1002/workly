// Time tracking: entries on tasks, and the report over them.

import {
  formatEffort,
  type LogTimeInput,
  type PageQuery,
  type TimeByTaskPage,
  type TimeByTaskQuery,
  type TimeEntry,
  type TimeEntryPage,
  type TimeReport,
  type TimeReportQuery,
} from "@workly/shared";

import { prisma } from "../database/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import { canDeleteTimeEntry } from "../policies/task-policy.js";
import type { Actor } from "../types/actor.js";
import { invalidField } from "../utils/app-error.js";
import { toDateOnly, todayIn } from "../utils/dates.js";
import { PERSON_FIELDS, toPerson } from "../utils/person.js";
import { authorizeTask, forbidden, notFound, reachableProjects } from "./authorization.service.js";
import { recordActivity } from "./project-change.service.js";
import { changeTask } from "./tasks.service.js";

const ENTRY_FIELDS = {
  id: true,
  minutes: true,
  workedOn: true,
  note: true,
  createdAt: true,
  user: { select: PERSON_FIELDS },
  task: { select: { project: { select: { archivedAt: true } } } },
} satisfies Prisma.TimeEntrySelect;

function toEntry(actor: Actor, entry: Prisma.TimeEntryGetPayload<{ select: typeof ENTRY_FIELDS }>): TimeEntry {
  const { user, task, workedOn, createdAt, ...fields } = entry;
  return {
    ...fields,
    user: toPerson(actor, user),
    workedOn: toDateOnly(workedOn),
    createdAt: createdAt.toISOString(),
    canDelete: !actor.isDemo && task.project.archivedAt === null && canDeleteTimeEntry(actor.permissions, user.id === actor.userId),
  };
}

/** Latest work first. */
export async function listTaskTime(actor: Actor, taskId: string, { page, pageSize }: PageQuery): Promise<TimeEntryPage> {
  await authorizeTask(actor, taskId);
  const [entries, total] = await Promise.all([
    prisma.timeEntry.findMany({
      relationLoadStrategy: "join",
      where: { taskId },
      select: ENTRY_FIELDS,
      orderBy: [{ workedOn: "desc" }, { createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.timeEntry.count({ where: { taskId } }),
  ]);
  return { items: entries.map((entry) => toEntry(actor, entry)), total, page, pageSize };
}

/** Always the person's own time. Also on finished tasks, because people often write it down later. */
export async function logTime(actor: Actor, taskId: string, { minutes, workedOn, note }: LogTimeInput): Promise<TimeEntry> {
  const day = new Date(workedOn);
  if (day > todayIn(actor.timeZone)) throw invalidField("workedOn", "The day cannot be in the future");
  let id = "";
  await changeTask(actor, taskId, async (tx, projectId) => {
    await authorizeTask(actor, taskId, "LOG_TIME", tx);
    const entry = await tx.timeEntry.create({
      data: { taskId, projectId, userId: actor.userId, minutes, workedOn: day, note: note || null },
      select: { id: true },
    });
    await recordActivity(tx, actor, { projectId, taskId }, [{ action: "TIME_LOGGED", detail: formatEffort(minutes) }]);
    id = entry.id;
  });
  return toEntry(actor, await prisma.timeEntry.findUniqueOrThrow({ relationLoadStrategy: "join", where: { id }, select: ENTRY_FIELDS }));
}

/** Entries are removed and added again, never edited, so the history of a task shows every correction. */
export async function deleteTimeEntry(actor: Actor, taskId: string, entryId: string): Promise<void> {
  await changeTask(actor, taskId, async (tx, projectId) => {
    await authorizeTask(actor, taskId, undefined, tx);
    const entry = await tx.timeEntry.findFirst({
      where: { id: entryId, taskId },
      select: { userId: true, minutes: true, user: { select: { name: true } } },
    });
    if (!entry) throw notFound("Time entry");
    const isOwn = entry.userId === actor.userId;
    if (!canDeleteTimeEntry(actor.permissions, isOwn)) throw forbidden();
    await tx.timeEntry.delete({ where: { id: entryId } });
    const detail = `${formatEffort(entry.minutes)}${isOwn ? "" : ` of ${entry.user.name}`}`;
    await recordActivity(tx, actor, { projectId, taskId }, [{ action: "TIME_REMOVED", detail }]);
  });
}

// ---------- Report ----------

const PEOPLE_SHOWN = 50;
const PROJECTS_SHOWN = 50;

/**
 * Entries in every project the person can reach, also archived ones: the work was done. Tasks in the trash are left out, as
 * in all other numbers. Without `report:view` people see only their own time, whatever they ask for.
 */
function reportFilter(actor: Actor, { projectId, userId, from, to }: TimeReportQuery) {
  return {
    AND: [
      actor.permissions.has("report:view") ? {} : { userId: actor.userId },
      { task: { deletedAt: null, project: { AND: [reachableProjects(actor), projectId ? { id: projectId } : {}] } } },
      userId ? { userId } : {},
      from || to ? { workedOn: { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to) } : {}) } } : {},
    ],
  } satisfies Prisma.TimeEntryWhereInput;
}

export async function getTimeReport(actor: Actor, query: TimeReportQuery): Promise<TimeReport> {
  const where = reportFilter(actor, query);
  const [byPerson, byProject] = await Promise.all([
    prisma.timeEntry.groupBy({ by: ["userId"], where, _sum: { minutes: true }, orderBy: [{ _sum: { minutes: "desc" } }, { userId: "asc" }] }),
    prisma.timeEntry.groupBy({ by: ["projectId"], where, _sum: { minutes: true }, orderBy: [{ _sum: { minutes: "desc" } }, { projectId: "asc" }] }),
  ]);
  const topPeople = byPerson.slice(0, PEOPLE_SHOWN);
  const topProjects = byProject.slice(0, PROJECTS_SHOWN);
  const [users, projects] = await Promise.all([
    prisma.user.findMany({ relationLoadStrategy: "join", where: { id: { in: topPeople.map(({ userId }) => userId) } }, select: PERSON_FIELDS }),
    prisma.project.findMany({ where: { id: { in: topProjects.map(({ projectId }) => projectId) } }, select: { id: true, name: true } }),
  ]);
  const userById = new Map(users.map((user) => [user.id, user]));
  const projectById = new Map(projects.map((project) => [project.id, project]));
  return {
    isPersonal: !actor.permissions.has("report:view"),
    totalMinutes: byPerson.reduce((total, group) => total + (group._sum.minutes ?? 0), 0),
    people: {
      total: byPerson.length,
      items: topPeople.flatMap(({ userId, _sum }) => {
        const user = userById.get(userId);
        return user ? [{ user: toPerson(actor, user), minutes: _sum.minutes ?? 0 }] : [];
      }),
    },
    projects: {
      total: byProject.length,
      items: topProjects.flatMap(({ projectId, _sum }) => {
        const project = projectById.get(projectId);
        return project ? [{ project, minutes: _sum.minutes ?? 0 }] : [];
      }),
    },
  };
}

/** The single entries behind the report, latest first. */
export async function findReportEntries(actor: Actor, query: TimeReportQuery, take: number) {
  const where = reportFilter(actor, query);
  const [entries, total] = await Promise.all([
    prisma.timeEntry.findMany({
      relationLoadStrategy: "join",
      where,
      select: {
        workedOn: true,
        minutes: true,
        note: true,
        user: { select: { name: true } },
        task: { select: { number: true, title: true, project: { select: { key: true, name: true } } } },
      },
      orderBy: [{ workedOn: "desc" }, { id: "desc" }],
      take,
    }),
    prisma.timeEntry.count({ where }),
  ]);
  return { entries, total };
}

/** Planned against actual, the tasks with the most time in the period first. */
export async function listTimeByTask(actor: Actor, { page, pageSize, ...filters }: TimeByTaskQuery): Promise<TimeByTaskPage> {
  const where = reportFilter(actor, filters);
  const [groups, total] = await Promise.all([
    prisma.timeEntry.groupBy({
      by: ["taskId"],
      where,
      _sum: { minutes: true },
      orderBy: [{ _sum: { minutes: "desc" } }, { taskId: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.task.count({ where: { timeEntries: { some: where } } }),
  ]);
  const taskId = { in: groups.map((group) => group.taskId) };
  const [tasks, totals] = await Promise.all([
    prisma.task.findMany({
      relationLoadStrategy: "join",
      where: { id: taskId },
      select: { id: true, number: true, title: true, estimateMinutes: true, project: { select: { id: true, key: true, name: true } } },
    }),
    prisma.timeEntry.groupBy({ by: ["taskId"], where: { taskId }, _sum: { minutes: true } }),
  ]);
  const taskById = new Map(tasks.map((task) => [task.id, task]));
  const totalById = new Map(totals.map((group) => [group.taskId, group._sum.minutes ?? 0]));
  return {
    items: groups.flatMap((group) => {
      const task = taskById.get(group.taskId);
      if (!task) return [];
      const { id, number, title, estimateMinutes, project } = task;
      return [
        {
          task: { id, key: `${project.key}-${number}`, title },
          project: { id: project.id, name: project.name },
          minutes: group._sum.minutes ?? 0,
          totalMinutes: totalById.get(id) ?? 0,
          estimateMinutes,
        },
      ];
    }),
    total,
    page,
    pageSize,
  };
}
