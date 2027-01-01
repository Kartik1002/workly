// Who works on what: workload of a person, and allocations across projects.

import {
  type Allocation,
  type AllocationPage,
  type AssignedTask,
  CLOSED_PROJECT_STATUSES,
  CLOSED_TASK_STATUSES,
  DUE_SOON_DAYS,
  type ListAllocationsQuery,
  type NamedItem,
  TASK_STATUS_KEYS,
  TASKS_PER_STATUS,
  type TaskStatusKey,
  type UserWork,
} from "@workly/shared";

import { prisma } from "../database/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { Actor } from "../types/actor.js";
import { avatarUrl } from "../utils/avatar-url.js";
import { toDateOnly, todayIn } from "../utils/dates.js";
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
  const today = todayIn(actor.timeZone);

  const [counts, overdueTasks, dueSoonTasks, managedProjects, allocation] = await Promise.all([
    prisma.task.groupBy({ by: ["status"], where, _count: true }),
    prisma.task.count({ where: { ...open, dueDate: { lt: today } } }),
    prisma.task.count({ where: { ...open, dueDate: { gte: today, lte: todayIn(actor.timeZone, DUE_SOON_DAYS) } } }),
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

interface MemberWork {
  userId: string;
  projectId: string;
  /** Without cancelled tasks, like every number here. */
  taskCount: number;
  openTaskCount: number;
  overdueTaskCount: number;
  features: NamedItem[];
  /** The most urgent ones. */
  firstOpenTasks: { id: string; number: number; title: string }[];
}

/**
 * What each person does in each project. The database counts, because a project can have thousands of tasks. In SQL, as
 * for the dashboard: Prisma cannot count over assignees and collaborators together. Nobody is both on one task.
 */
export function findMemberWork(actor: Actor, userIds: string[], projectIds: string[]): Promise<MemberWork[]> {
  return prisma.$queryRaw<MemberWork[]>`
    WITH work AS (
      SELECT assignee_id AS user_id, project_id, id, number, title, status, due_date, feature_id FROM tasks
      WHERE project_id = ANY(${projectIds}::uuid[]) AND assignee_id = ANY(${userIds}::uuid[]) AND deleted_at IS NULL AND status <> 'CANCELLED'
      UNION ALL
      SELECT c.user_id, t.project_id, t.id, t.number, t.title, t.status, t.due_date, t.feature_id
      FROM task_collaborators c JOIN tasks t ON t.id = c.task_id
      WHERE t.project_id = ANY(${projectIds}::uuid[]) AND c.user_id = ANY(${userIds}::uuid[]) AND t.deleted_at IS NULL AND t.status <> 'CANCELLED'
    ), ranked AS (
      SELECT *, row_number() OVER (PARTITION BY user_id, project_id, status = 'COMPLETED' ORDER BY due_date NULLS LAST, id) AS place FROM work
    )
    SELECT
      r.user_id AS "userId",
      r.project_id AS "projectId",
      count(*)::int AS "taskCount",
      count(*) FILTER (WHERE r.status <> 'COMPLETED')::int AS "openTaskCount",
      count(*) FILTER (WHERE r.status <> 'COMPLETED' AND r.due_date < ${toDateOnly(todayIn(actor.timeZone))}::date)::int AS "overdueTaskCount",
      coalesce(
        jsonb_agg(DISTINCT jsonb_build_object('id', f.id, 'name', f.name)) FILTER (WHERE f.id IS NOT NULL), '[]'
      ) AS "features",
      coalesce(
        jsonb_agg(jsonb_build_object('id', r.id, 'number', r.number, 'title', r.title) ORDER BY r.place)
          FILTER (WHERE r.status <> 'COMPLETED' AND r.place <= ${OPEN_TASKS_SHOWN}), '[]'
      ) AS "firstOpenTasks"
    FROM ranked r LEFT JOIN features f ON f.id = r.feature_id
    GROUP BY r.user_id, r.project_id`;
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
  const work = await findMemberWork(
    actor,
    members.map((member) => member.user.id),
    members.map((member) => member.project.id),
  );

  const items = members.map(({ user, project, role, allocationPercent }): Allocation => {
    const own = work.find((item) => item.userId === user.id && item.projectId === project.id);
    return {
      user: { id: user.id, name: user.name, jobTitle: user.jobTitle, avatarUrl: avatarUrl(user.id, user.avatar) },
      project: { id: project.id, key: project.key, name: project.name, status: project.status },
      projectRole: role,
      isManager: project.managerId === user.id,
      allocationPercent,
      features: own?.features ?? [],
      taskCount: own?.taskCount ?? 0,
      openTaskCount: own?.openTaskCount ?? 0,
      openTasks: (own?.firstOpenTasks ?? []).map(({ id, number, title }) => ({ id, key: `${project.key}-${number}`, title })),
    };
  });
  return { items, total, page, pageSize };
}
