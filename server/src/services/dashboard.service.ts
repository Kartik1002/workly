// Numbers and lists of both dashboards. The database counts, inside the projects the person can reach.

import {
  CLOSED_TASK_STATUSES,
  DUE_SOON_DAYS,
  type PersonalDashboard,
  type PersonalDashboardQuery,
  type ReportDashboard,
  type ReportDashboardQuery,
  RUNNING_PROJECT_STATUSES,
  TASK_PRIORITY_KEYS,
  TASK_STATUS_KEYS,
  UPCOMING_DEADLINE_DAYS,
} from "@workly/shared";

import { prisma } from "../database/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import { calculateProgress } from "../policies/progress.js";
import type { Actor } from "../types/actor.js";
import { startOfDayIn, toDateOnly, todayIn } from "../utils/dates.js";
import { PERSON_FIELDS, toPerson } from "../utils/person.js";
import { notFound, reachableProjects } from "./authorization.service.js";
import { listLatestActivity } from "./project-feed.service.js";
import { countTasks } from "./projects.service.js";
import { findTasks, involving } from "./task-query.service.js";
import { UNFINISHED_PROJECT } from "./work.service.js";

/**
 * Numbers for the two dashboards. The database counts; only the few rows that are shown are read. Both start with the
 * projects that the person can reach, so every number follows the same access rule as the lists.
 */

const PROJECTS_SHOWN = 8;
const PEOPLE_SHOWN = 10;
const TASKS_SHOWN = 6;
const DEADLINES_SHOWN = 8;
const ACTIVITY_SHOWN = 8;

const OPEN = { status: { notIn: [...CLOSED_TASK_STATUSES] } } satisfies Prisma.TaskWhereInput;
const BY_DUE_DATE = [{ dueDate: "asc" }, { priority: "asc" }, { id: "asc" }] satisfies Prisma.TaskOrderByWithRelationInput[];

/** One chosen project, or every current one. A project out of reach answers 404, like everywhere else. */
async function findScope(actor: Actor, projectId: string | undefined) {
  const projects = await prisma.project.findMany({
    where: { AND: [reachableProjects(actor), projectId ? { id: projectId } : { archivedAt: null }] },
    select: { id: true, status: true },
  });
  if (projectId && projects.length === 0) throw notFound("Project");
  return projects;
}

// ---------- Reports ----------

interface MemberLoad {
  userId: string;
  assignedTasks: number;
  completedTasks: number;
  openTasks: number;
  overdueTasks: number;
}

/**
 * The people with the most open work. In SQL, because Prisma cannot count over assignees and collaborators together.
 * Nobody is both on one task (tasks.service.ts), so nothing is counted twice.
 */
function findBusiestPeople(actor: Actor, projectIds: string[], isCompanyWide: boolean): Promise<MemberLoad[]> {
  return prisma.$queryRaw<MemberLoad[]>`
    WITH work AS (
      SELECT assignee_id AS user_id, status, due_date FROM tasks
      WHERE project_id = ANY(${projectIds}::uuid[]) AND deleted_at IS NULL AND status <> 'CANCELLED' AND assignee_id IS NOT NULL
      UNION ALL
      SELECT c.user_id, t.status, t.due_date FROM task_collaborators c JOIN tasks t ON t.id = c.task_id
      WHERE t.project_id = ANY(${projectIds}::uuid[]) AND t.deleted_at IS NULL AND t.status <> 'CANCELLED'
    ), load AS (
      SELECT
        user_id,
        count(*)::int AS assigned,
        count(*) FILTER (WHERE status = 'COMPLETED')::int AS completed,
        count(*) FILTER (WHERE status <> 'COMPLETED' AND due_date < ${toDateOnly(todayIn(actor.timeZone))}::date)::int AS overdue
      FROM work GROUP BY user_id
    )
    SELECT
      u.id AS "userId",
      coalesce(load.assigned, 0) AS "assignedTasks",
      coalesce(load.completed, 0) AS "completedTasks",
      coalesce(load.assigned - load.completed, 0) AS "openTasks",
      coalesce(load.overdue, 0) AS "overdueTasks"
    FROM users u LEFT JOIN load ON load.user_id = u.id
    WHERE u.organization_id = ${actor.organizationId}::uuid AND u.deactivated_at IS NULL
      AND (${isCompanyWide} OR EXISTS (
        SELECT 1 FROM project_members m
        WHERE m.user_id = u.id AND m.left_at IS NULL AND m.project_id = ANY(${projectIds}::uuid[])
      ))
    ORDER BY "openTasks" DESC, "assignedTasks" DESC, u.name, u.id
    LIMIT ${PEOPLE_SHOWN}`;
}

async function getTeam(actor: Actor, projectIds: string[], isCompanyWide: boolean): Promise<NonNullable<ReportDashboard["team"]>["items"]> {
  const loads = await findBusiestPeople(actor, projectIds, isCompanyWide);
  const users = await prisma.user.findMany({
    relationLoadStrategy: "join",
    where: { id: { in: loads.map((load) => load.userId) } },
    select: { ...PERSON_FIELDS, role: { select: { name: true } }, department: { select: { name: true } } },
  });
  const byId = new Map(users.map((user) => [user.id, user]));
  return loads.flatMap(({ userId, ...counts }) => {
    const user = byId.get(userId);
    return user ? [{ user: toPerson(actor, user), department: user.department?.name ?? null, role: user.role.name, ...counts }] : [];
  });
}

async function getProjectOverview(actor: Actor, projectIds: string[]): Promise<ReportDashboard["projects"]["items"]> {
  const projects = await prisma.project.findMany({
    relationLoadStrategy: "join",
    where: { id: { in: projectIds } },
    select: { id: true, key: true, name: true, status: true, startDate: true, endDate: true, manager: { select: PERSON_FIELDS } },
    orderBy: [{ endDate: "asc" }, { id: "asc" }],
    take: PROJECTS_SHOWN,
  });
  const tasks = await countTasks(projects.map((project) => project.id));
  return projects.map(({ manager, startDate, endDate, ...project }) => ({
    ...project,
    manager: toPerson(actor, manager),
    progress: calculateProgress(tasks.get(project.id) ?? []),
    startDate: toDateOnly(startDate),
    endDate: toDateOnly(endDate),
  }));
}

async function getUpcomingDeadlines(actor: Actor, projectIds: string[]): Promise<ReportDashboard["upcomingDeadlines"]> {
  const range = { gte: todayIn(actor.timeZone), lte: todayIn(actor.timeZone, UPCOMING_DEADLINE_DAYS) };
  const [projects, tasks] = await Promise.all([
    prisma.project.findMany({
      relationLoadStrategy: "join",
      where: { id: { in: projectIds }, endDate: range },
      select: { id: true, name: true, endDate: true, manager: { select: PERSON_FIELDS } },
      orderBy: [{ endDate: "asc" }, { id: "asc" }],
      take: DEADLINES_SHOWN,
    }),
    prisma.task.findMany({
      relationLoadStrategy: "join",
      where: { projectId: { in: projectIds }, deletedAt: null, ...OPEN, dueDate: range },
      select: {
        id: true,
        title: true,
        dueDate: true,
        project: { select: { id: true, name: true } },
        assignee: { select: { user: { select: PERSON_FIELDS } } },
      },
      orderBy: BY_DUE_DATE,
      take: DEADLINES_SHOWN,
    }),
  ]);
  return [
    ...projects.map(({ id, name, endDate, manager }) => ({
      type: "PROJECT" as const,
      id,
      name,
      project: { id, name },
      owner: toPerson(actor, manager),
      dueDate: toDateOnly(endDate),
    })),
    ...tasks.flatMap(({ id, title, dueDate, project, assignee }) =>
      dueDate
        ? [{ type: "TASK" as const, id, name: title, project, owner: assignee && toPerson(actor, assignee.user), dueDate: toDateOnly(dueDate) }]
        : [],
    ),
  ]
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, DEADLINES_SHOWN);
}

/** The route requires `report:view`. Only `project:read_all` makes the numbers cover the whole company. */
export async function getReportDashboard(actor: Actor, { projectId, from, to }: ReportDashboardQuery): Promise<ReportDashboard> {
  const scope = await findScope(actor, projectId);
  const isCompanyWide = !projectId && actor.permissions.has("project:read_all");
  const projectIds = scope.map((project) => project.id);
  const running: readonly string[] = RUNNING_PROJECT_STATUSES;
  const finished: readonly string[] = UNFINISHED_PROJECT.status.notIn;
  const unfinishedIds = scope.filter((project) => !finished.includes(project.status)).map((project) => project.id);
  // Someone who chose a finished project still wants to see it.
  const shownIds = projectId ? projectIds : unfinishedIds;

  // `to` includes its whole day.
  const createdAt = { ...(from ? { gte: startOfDayIn(actor.timeZone, from) } : {}), ...(to ? { lt: startOfDayIn(actor.timeZone, to, 1) } : {}) };
  const tasks: Prisma.TaskWhereInput = { projectId: { in: projectIds }, deletedAt: null, ...(from || to ? { createdAt } : {}) };
  const people: Prisma.UserWhereInput = {
    organizationId: actor.organizationId,
    deactivatedAt: null,
    ...(isCompanyWide ? {} : { memberships: { some: { leftAt: null, projectId: { in: projectIds } } } }),
  };

  const [groups, overdueTasks, totalEmployees, projects, team, recentTasks, upcomingDeadlines] = await Promise.all([
    prisma.task.groupBy({ by: ["status", "priority"], where: tasks, _count: true }),
    prisma.task.count({ where: { ...tasks, ...OPEN, dueDate: { lt: todayIn(actor.timeZone) } } }),
    prisma.user.count({ where: people }),
    getProjectOverview(actor, shownIds),
    // Department, role and workload are employee details.
    actor.permissions.has("user:read") ? getTeam(actor, projectIds, isCompanyWide) : null,
    findTasks(actor, tasks, [{ createdAt: "desc" }, { id: "desc" }], TASKS_SHOWN),
    getUpcomingDeadlines(actor, unfinishedIds),
  ]);

  const closed: readonly string[] = CLOSED_TASK_STATUSES;
  const sum = (matches: (group: (typeof groups)[number]) => boolean) =>
    groups.reduce((total, group) => (matches(group) ? total + group._count : total), 0);
  const tasksByStatus = TASK_STATUS_KEYS.map((status) => ({ status, count: sum((group) => group.status === status) }));
  return {
    isCompanyWide,
    summary: {
      totalEmployees,
      activeProjects: scope.filter((project) => running.includes(project.status)).length,
      totalTasks: sum(() => true),
      completedTasks: sum((group) => group.status === "COMPLETED"),
      inProgressTasks: sum((group) => group.status === "IN_PROGRESS"),
      overdueTasks,
    },
    tasksByStatus,
    tasksByPriority: TASK_PRIORITY_KEYS.map((priority) => ({
      priority,
      count: sum((group) => group.priority === priority && !closed.includes(group.status)),
    })),
    projects: { total: shownIds.length, items: projects },
    team: team && { total: totalEmployees, items: team },
    recentTasks,
    upcomingDeadlines,
  };
}

// ---------- Personal ----------

/** Only about the signed-in person, so it needs no permission. There is no way to ask for someone else. */
export async function getPersonalDashboard(actor: Actor, { projectId }: PersonalDashboardQuery): Promise<PersonalDashboard> {
  const scope = await findScope(actor, projectId);
  const mine: Prisma.TaskWhereInput = {
    AND: [{ projectId: { in: scope.map((project) => project.id) }, deletedAt: null }, involving(actor.userId)],
  };
  const group = async (where: Prisma.TaskWhereInput) => {
    const open = { AND: [mine, OPEN, where] };
    const [total, items] = await Promise.all([prisma.task.count({ where: open }), findTasks(actor, open, BY_DUE_DATE, TASKS_SHOWN)]);
    return { total, items };
  };
  const today = todayIn(actor.timeZone);

  const [statuses, overdue, dueToday, upcoming, highPriority, recentActivity] = await Promise.all([
    prisma.task.groupBy({ by: ["status"], where: mine, _count: true }),
    group({ dueDate: { lt: today } }),
    group({ dueDate: today }),
    group({ dueDate: { gt: today, lte: todayIn(actor.timeZone, DUE_SOON_DAYS) } }),
    group({ priority: { in: ["CRITICAL", "HIGH"] } }),
    listLatestActivity(actor, { task: mine }, ACTIVITY_SHOWN),
  ]);
  const countOf = (status: string) => statuses.find((item) => item.status === status)?._count ?? 0;
  return {
    summary: {
      totalTasks: statuses.reduce((total, item) => total + item._count, 0),
      completedTasks: countOf("COMPLETED"),
      inProgressTasks: countOf("IN_PROGRESS"),
    },
    overdue,
    dueToday,
    upcoming,
    highPriority,
    recentActivity,
  };
}
