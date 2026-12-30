import {
  type Allocation,
  type AllocationPage,
  type AssignedTask,
  CLOSED_PROJECT_STATUSES,
  CLOSED_TASK_STATUSES,
  DUE_SOON_DAYS,
  type ListAllocationsQuery,
  TASK_STATUS_KEYS,
  TASKS_PER_STATUS,
  type TaskStatusKey,
  type UserWork,
} from "@workly/shared";

import { prisma } from "../database/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { Actor } from "../types/actor.js";
import { avatarUrl } from "../utils/avatar-url.js";
import { toDateOnly, utcToday } from "../utils/dates.js";
import { escapeLike } from "../utils/prisma-errors.js";
import { reachableProjects } from "./authorization.service.js";
import { userNotFound } from "./users.service.js";

/**
 * What people work on. Every query starts from `reachableProjects`, so a colleague's profile never reveals a
 * project that the viewer is not in. The numbers therefore depend on who is looking. Archived projects are left out.
 */

const OPEN_TASKS_SHOWN = 3;
export const UNFINISHED_PROJECT = { status: { notIn: [...CLOSED_PROJECT_STATUSES] } } satisfies Prisma.ProjectWhereInput;

export function currentProjects(actor: Actor): Prisma.ProjectWhereInput {
  return { AND: [reachableProjects(actor), { archivedAt: null }] };
}

async function assertSameCompany(actor: Actor, userId: string): Promise<void> {
  const count = await prisma.user.count({ where: { id: userId, organizationId: actor.organizationId } });
  if (count === 0) throw userNotFound();
}

/** Tasks where one of these people is the main assignee or a collaborator. */
export function tasksOf(userIds: string[]): Prisma.TaskWhereInput {
  return {
    OR: [{ assigneeId: { in: userIds } }, { collaborators: { some: { userId: { in: userIds } } } }],
  };
}

function listTasks(where: Prisma.TaskWhereInput, status: TaskStatusKey) {
  return prisma.task.findMany({
    relationLoadStrategy: "join",
    where: { ...where, status },
    select: {
      id: true,
      number: true,
      title: true,
      priority: true,
      dueDate: true,
      assigneeId: true,
      project: { select: { id: true, key: true, name: true } },
    },
    orderBy:
      status === "COMPLETED"
        ? [{ completedAt: "desc" }, { id: "asc" }]
        : [{ dueDate: { sort: "asc", nulls: "last" } }, { priority: "asc" }, { id: "asc" }],
    take: TASKS_PER_STATUS,
  });
}

export async function getUserWork(actor: Actor, userId: string): Promise<UserWork> {
  await assertSameCompany(actor, userId);

  const projects = currentProjects(actor);
  const where: Prisma.TaskWhereInput = { deletedAt: null, project: projects, ...tasksOf([userId]) };
  const open = { ...where, status: { notIn: [...CLOSED_TASK_STATUSES] } };
  const today = utcToday();

  const [counts, overdueTasks, dueSoonTasks, managedProjects, allocation] = await Promise.all([
    prisma.task.groupBy({ by: ["status"], where, _count: true }),
    prisma.task.count({ where: { ...open, dueDate: { lt: today } } }),
    prisma.task.count({ where: { ...open, dueDate: { gte: today, lte: utcToday(DUE_SOON_DAYS) } } }),
    prisma.project.count({ where: { AND: [projects, { managerId: userId, ...UNFINISHED_PROJECT }] } }),
    prisma.projectMember.aggregate({
      where: { userId, leftAt: null, project: { AND: [projects, UNFINISHED_PROJECT] } },
      _sum: { allocationPercent: true },
    }),
  ]);

  const totals = new Map(counts.map((group) => [group.status, group._count]));
  const tasksByStatus = await Promise.all(
    TASK_STATUS_KEYS.filter((status) => totals.has(status)).map(async (status) => ({
      status,
      total: totals.get(status) ?? 0,
      tasks: (await listTasks(where, status)).map(
        ({ number, dueDate, assigneeId, ...task }): AssignedTask => ({
          ...task,
          key: `${task.project.key}-${number}`,
          dueDate: dueDate && toDateOnly(dueDate),
          isCollaborator: assigneeId !== userId,
        }),
      ),
    })),
  );

  const completedTasks = totals.get("COMPLETED") ?? 0;
  const openTasks = [...totals.values()].reduce((sum, count) => sum + count, 0) - completedTasks - (totals.get("CANCELLED") ?? 0);
  return {
    workload: {
      openTasks,
      overdueTasks,
      dueSoonTasks,
      completedTasks,
      managedProjects,
      allocationPercent: allocation._sum.allocationPercent,
    },
    tasksByStatus,
  };
}

/** Everyone in every reachable project, or one person's projects when `userId` is given. */
export async function listAllocations(
  actor: Actor,
  { search, page, pageSize }: ListAllocationsQuery,
  userId?: string,
): Promise<AllocationPage> {
  if (userId) await assertSameCompany(actor, userId);

  const name = search ? ({ contains: escapeLike(search), mode: "insensitive" } as const) : undefined;
  const where: Prisma.ProjectMemberWhereInput = {
    leftAt: null,
    project: currentProjects(actor),
    // The company-wide list shows current staff. One person's own list also works after they were deactivated.
    ...(userId ? { userId } : { user: { deactivatedAt: null } }),
    ...(name ? { OR: [{ user: { name } }, { project: { name } }] } : {}),
  };

  const [members, total] = await Promise.all([
    prisma.projectMember.findMany({
      relationLoadStrategy: "join",
      where,
      select: {
        role: true,
        allocationPercent: true,
        user: { select: { id: true, name: true, jobTitle: true, avatar: { select: { updatedAt: true } } } },
        project: { select: { id: true, key: true, name: true, status: true, managerId: true } },
      },
      orderBy: [{ user: { name: "asc" } }, { userId: "asc" }, { project: { name: "asc" } }, { projectId: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.projectMember.count({ where }),
  ]);

  // One query for the whole page instead of one per row.
  const tasks = await prisma.task.findMany({
    relationLoadStrategy: "join",
    where: {
      deletedAt: null,
      status: { not: "CANCELLED" },
      projectId: { in: [...new Set(members.map((member) => member.project.id))] },
      ...tasksOf([...new Set(members.map((member) => member.user.id))]),
    },
    select: {
      id: true,
      number: true,
      title: true,
      status: true,
      projectId: true,
      assigneeId: true,
      feature: { select: { id: true, name: true } },
      collaborators: { select: { userId: true } },
    },
    orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { id: "asc" }],
  });

  const items = members.map(({ user, project, role, allocationPercent }): Allocation => {
    const own = tasks.filter(
      (task) =>
        task.projectId === project.id &&
        (task.assigneeId === user.id || task.collaborators.some((person) => person.userId === user.id)),
    );
    const open = own.filter((task) => task.status !== "COMPLETED");
    const features = new Map(own.flatMap(({ feature }) => (feature ? [[feature.id, feature]] : [])));
    return {
      user: { id: user.id, name: user.name, jobTitle: user.jobTitle, avatarUrl: avatarUrl(user.id, user.avatar) },
      project: { id: project.id, key: project.key, name: project.name, status: project.status },
      projectRole: role,
      isManager: project.managerId === user.id,
      allocationPercent,
      features: [...features.values()],
      taskCount: own.length,
      openTaskCount: open.length,
      openTasks: open
        .slice(0, OPEN_TASKS_SHOWN)
        .map(({ id, number, title }) => ({ id, key: `${project.key}-${number}`, title })),
    };
  });
  return { items, total, page, pageSize };
}
