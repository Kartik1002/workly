// Lists, creates and changes projects.

import type {
  CreateProjectInput,
  ListProjectsQuery,
  Project,
  ProjectDetails,
  ProjectPage,
  TaskStatusKey,
  UpdateProjectInput,
} from "@workly/shared";

import { type Db, prisma } from "../database/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import { calculateProgress } from "../policies/progress.js";
import type { Actor } from "../types/actor.js";
import { invalidField } from "../utils/app-error.js";
import { toDateOnly } from "../utils/dates.js";
import { PERSON_FIELDS, toPerson } from "../utils/person.js";
import { escapeLike, isUniqueViolation } from "../utils/prisma-errors.js";
import { authorizeProject, reachableProjects } from "./authorization.service.js";
import { type ActivityEvent, changeProject, conflict, recordActivity, TRANSACTION_OPTIONS } from "./project-change.service.js";

const PROJECT_FIELDS = {
  id: true,
  key: true,
  name: true,
  client: true,
  description: true,
  status: true,
  priority: true,
  startDate: true,
  endDate: true,
  forecastDate: true,
  archivedAt: true,
  manager: { select: PERSON_FIELDS },
  members: {
    where: { leftAt: null },
    select: { user: { select: PERSON_FIELDS } },
    orderBy: [{ joinedAt: "asc" }, { userId: "asc" }],
  },
} satisfies Prisma.ProjectSelect;

/** The original deadline is the first row of the history. */
export const ORIGINAL_DEADLINE = {
  where: { kind: "DEADLINE", previousDate: null },
  select: { newDate: true },
  orderBy: { createdAt: "asc" },
  take: 1,
} satisfies Prisma.DeadlineChangeHistoryFindManyArgs;

type StatusCount = { status: TaskStatusKey; count: number };

function toProject(
  actor: Actor,
  project: Prisma.ProjectGetPayload<{ select: typeof PROJECT_FIELDS }>,
  tasks: StatusCount[],
): Project {
  const { id, key, name, client, description, status, priority, startDate, endDate, forecastDate } = project;
  return {
    id,
    key,
    name,
    client,
    description,
    status,
    priority,
    startDate: toDateOnly(startDate),
    endDate: toDateOnly(endDate),
    forecastDate: forecastDate && toDateOnly(forecastDate),
    isArchived: project.archivedAt !== null,
    manager: toPerson(actor, project.manager),
    members: project.members.map(({ user }) => toPerson(actor, user)),
    progress: calculateProgress(tasks),
  };
}

export async function countTasks(projectIds: string[]): Promise<Map<string, StatusCount[]>> {
  const groups = await prisma.task.groupBy({
    by: ["projectId", "status"],
    where: { projectId: { in: projectIds }, deletedAt: null },
    _count: true,
  });
  const counts = new Map<string, StatusCount[]>(projectIds.map((id) => [id, []]));
  for (const { projectId, status, _count } of groups) counts.get(projectId)?.push({ status, count: _count });
  return counts;
}

export async function listProjects(actor: Actor, query: ListProjectsQuery): Promise<ProjectPage> {
  const { search, status, priority, archived, sortBy, sortDirection, page, pageSize } = query;
  const text = search ? ({ contains: escapeLike(search), mode: "insensitive" } as const) : undefined;
  const where: Prisma.ProjectWhereInput = {
    AND: [
      reachableProjects(actor),
      {
        archivedAt: archived ? { not: null } : null,
        ...(status ? { status } : {}),
        ...(priority ? { priority } : {}),
        ...(text ? { OR: [{ name: text }, { client: text }, { key: text }] } : {}),
      },
    ],
  };

  const [projects, total] = await Promise.all([
    prisma.project.findMany({
      relationLoadStrategy: "join",
      where,
      select: PROJECT_FIELDS,
      orderBy: [{ [sortBy]: sortDirection }, { id: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.project.count({ where }),
  ]);
  const tasks = await countTasks(projects.map((project) => project.id));
  return { items: projects.map((project) => toProject(actor, project, tasks.get(project.id) ?? [])), total, page, pageSize };
}

export async function getProject(actor: Actor, projectId: string): Promise<ProjectDetails> {
  await authorizeProject(actor, projectId);
  const [project, tasks] = await Promise.all([
    prisma.project.findUniqueOrThrow({
      relationLoadStrategy: "join",
      where: { id: projectId },
      select: { ...PROJECT_FIELDS, createdAt: true, deadlineChanges: ORIGINAL_DEADLINE },
    }),
    countTasks([projectId]),
  ]);
  return {
    ...toProject(actor, project, tasks.get(projectId) ?? []),
    originalEndDate: toDateOnly(project.deadlineChanges[0]?.newDate ?? project.endDate),
    archivedAt: project.archivedAt?.toISOString() ?? null,
    createdAt: project.createdAt.toISOString(),
  };
}

/** Naming someone who could not edit the project would leave it without a working manager. */
async function assertCanManage(actor: Actor, userId: string, db: Db): Promise<string> {
  const user = await db.user.findFirst({
    where: {
      id: userId,
      organizationId: actor.organizationId,
      deactivatedAt: null,
      role: { permissions: { some: { permission: { key: "project:update" } } } },
    },
    select: { name: true },
  });
  if (!user) throw invalidField("managerId", "Choose an active person whose role can manage projects");
  return user.name;
}

export async function createProject(actor: Actor, input: CreateProjectInput): Promise<ProjectDetails> {
  const { members = [], startDate, endDate, forecastDate, description = "", status, priority, ...fields } = input;
  const { organizationId, userId: actorId } = actor;
  const { managerId } = fields;

  const people = new Map(members.map((member) => [member.userId, member]));
  if (!people.has(managerId)) people.set(managerId, { userId: managerId });
  // Without this, someone who hands the new project to a colleague could not open it.
  if (!actor.permissions.has("project:read_all") && !people.has(actorId)) people.set(actorId, { userId: actorId });
  const userIds = [...people.keys()];

  try {
    const id = await prisma.$transaction(
      async (tx) => {
        await assertCanManage(actor, managerId, tx);
        const found = await tx.user.count({ where: { id: { in: userIds }, organizationId, deactivatedAt: null } });
        if (found !== userIds.length) throw invalidField("members", "One of these people is not an active employee");

        const now = new Date();
        const forecast = forecastDate && forecastDate !== endDate ? new Date(forecastDate) : null;
        const project = await tx.project.create({
          data: {
            ...fields,
            description,
            ...(status ? { status } : {}),
            ...(priority ? { priority } : {}),
            organizationId,
            startDate: new Date(startDate),
            endDate: new Date(endDate),
            forecastDate: forecast,
            createdById: actorId,
            updatedById: actorId,
          },
          select: { id: true },
        });
        await tx.projectMember.createMany({
          data: [...people.values()].map(({ userId, role, allocationPercent = null }) => ({
            projectId: project.id,
            organizationId,
            userId,
            allocationPercent,
            joinedAt: now,
            ...(role ? { role } : {}),
          })),
        });
        const history = { projectId: project.id, changedById: actorId };
        await tx.deadlineChangeHistory.createMany({
          data: [
            { ...history, newDate: new Date(endDate) },
            ...(forecast ? [{ ...history, kind: "FORECAST" as const, newDate: forecast }] : []),
          ],
        });
        await recordActivity(tx, actor, { projectId: project.id }, [{ action: "CREATED" }]);
        return project.id;
      },
      TRANSACTION_OPTIONS,
    );
    return await getProject(actor, id);
  } catch (error) {
    throw isUniqueViolation(error) ? conflict("Another project already uses this key", "key", error) : error;
  }
}

const isSameDate = (a: Date | null, b: Date | null) => a?.getTime() === b?.getTime();

export async function updateProject(actor: Actor, projectId: string, input: UpdateProjectInput): Promise<ProjectDetails> {
  const { reason, isArchived, managerId, startDate, endDate, forecastDate, ...details } = input;
  const { userId: actorId, organizationId } = actor;

  const change = async (tx: Db): Promise<void> => {
    const { manager, ...project } = await tx.project.findUniqueOrThrow({
      where: { id: projectId },
      include: { manager: { select: { name: true } } },
    });
    if (project.archivedAt && isArchived !== false) throw conflict("This project is archived. Restore it to make changes");

    const data: Prisma.ProjectUncheckedUpdateInput = {};
    const events: ActivityEvent[] = [];

    // ---------- Details ----------
    let hasNewDetails = false;
    for (const key of ["name", "client", "description"] as const) {
      const value = details[key];
      if (value === undefined || value === project[key]) continue;
      data[key] = value;
      hasNewDetails = true;
    }
    if (details.status && details.status !== project.status) {
      data.status = details.status;
      events.push({ action: "STATUS_CHANGED", detail: details.status, previous: project.status });
    }
    if (details.priority && details.priority !== project.priority) {
      data.priority = details.priority;
      events.push({ action: "PRIORITY_CHANGED", detail: details.priority, previous: project.priority });
    }
    if (managerId && managerId !== project.managerId) {
      const name = await assertCanManage(actor, managerId, tx);
      await tx.projectMember.upsert({
        where: { projectId_userId: { projectId, userId: managerId } },
        create: { projectId, organizationId, userId: managerId, joinedAt: new Date() },
        update: { leftAt: null },
      });
      data.managerId = managerId;
      events.push({ action: "MANAGER_CHANGED", detail: name, previous: manager.name });
    }

    // ---------- Dates ----------
    const start = startDate ? new Date(startDate) : project.startDate;
    const end = endDate ? new Date(endDate) : project.endDate;
    const expected = forecastDate === undefined ? project.forecastDate : forecastDate === null ? null : new Date(forecastDate);
    // A forecast equal to the agreed date says nothing new.
    const forecast = isSameDate(expected, end) ? null : expected;
    if (end < start) {
      throw invalidField(endDate ? "endDate" : "startDate", "The delivery date must be on or after the start date");
    }
    if (forecast && forecast < start) {
      throw invalidField(forecastDate ? "forecastDate" : "startDate", "The forecast must be on or after the start date");
    }
    if (!isSameDate(start, project.startDate)) {
      data.startDate = start;
      hasNewDetails = true;
    }

    const history: Prisma.DeadlineChangeHistoryCreateManyInput[] = [];
    const revise = (kind: "DEADLINE" | "FORECAST", previousDate: Date | null, newDate: Date | null) => {
      if (!reason) throw invalidField("reason", "Say why the date changes");
      history.push({ projectId, kind, previousDate, newDate, reason, changedById: actorId });
      events.push({
        action: kind === "DEADLINE" ? "DUE_DATE_CHANGED" : "FORECAST_CHANGED",
        detail: newDate && toDateOnly(newDate),
        previous: previousDate && toDateOnly(previousDate),
      });
    };
    if (!isSameDate(end, project.endDate)) {
      revise("DEADLINE", project.endDate, end);
      data.endDate = end;
    }
    if (!isSameDate(forecast, project.forecastDate)) {
      revise("FORECAST", project.forecastDate, forecast);
      data.forecastDate = forecast;
    }

    // ---------- Archive ----------
    if (isArchived !== undefined && isArchived !== (project.archivedAt !== null)) {
      Object.assign(data, isArchived ? { archivedAt: new Date(), archivedById: actorId } : { archivedAt: null, archivedById: null });
      events.push({ action: isArchived ? "ARCHIVED" : "UNARCHIVED" });
    }

    if (hasNewDetails) events.unshift({ action: "DETAILS_EDITED" });
    if (events.length === 0) return;
    await tx.project.update({ where: { id: projectId }, data: { ...data, updatedById: actorId }, select: { id: true } });
    await tx.deadlineChangeHistory.createMany({ data: history });
    await recordActivity(tx, actor, { projectId }, events);
  };

  await changeProject(actor, projectId, "project:update", change, { allowArchived: true });
  return getProject(actor, projectId);
}
