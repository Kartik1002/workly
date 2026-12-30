import {
  type AddProjectMemberInput,
  CLOSED_TASK_STATUSES,
  ERROR_CODES,
  type NamedItem,
  type ProjectMember,
  type UpdateProjectMemberInput,
} from "@workly/shared";

import { type Db, prisma } from "../database/prisma.js";
import type { Actor } from "../types/actor.js";
import { AppError, invalidField } from "../utils/app-error.js";
import { utcToday } from "../utils/dates.js";
import { PERSON_FIELDS, toPerson } from "../utils/person.js";
import { authorizeProject } from "./authorization.service.js";
import { changeProject, conflict, recordActivity } from "./project-change.service.js";
import { currentProjects, tasksOf, UNFINISHED_PROJECT } from "./work.service.js";

const OPEN_TASK = { status: { notIn: [...CLOSED_TASK_STATUSES] } };
const closedStatuses: ReadonlySet<string> = new Set(CLOSED_TASK_STATUSES);

function memberNotFound(): AppError {
  return new AppError(404, ERROR_CODES.NOT_FOUND, "This person is not in the project.");
}

/**
 * The current team with what each person is responsible for. Skills, allocation and total workload are employee
 * details, so they need `user:read`: a client who follows the project as a viewer gets the names and roles only.
 */
export async function listProjectMembers(actor: Actor, projectId: string): Promise<ProjectMember[]> {
  await authorizeProject(actor, projectId);
  const canSeeStaffing = actor.permissions.has("user:read");

  const [project, members] = await Promise.all([
    prisma.project.findUniqueOrThrow({ where: { id: projectId }, select: { managerId: true } }),
    prisma.projectMember.findMany({
      relationLoadStrategy: "join",
      where: { projectId, leftAt: null },
      select: {
        userId: true,
        role: true,
        allocationPercent: true,
        joinedAt: true,
        milestones: { where: { status: { not: "COMPLETED" } }, select: { id: true, name: true }, orderBy: { dueDate: "asc" } },
        user: {
          select: {
            ...PERSON_FIELDS,
            deactivatedAt: true,
            skills: { select: { skill: { select: { id: true, name: true } } }, orderBy: { skill: { name: "asc" } } },
          },
        },
      },
      orderBy: [{ user: { name: "asc" } }, { userId: "asc" }],
    }),
  ]);

  const userIds = members.map((member) => member.userId);
  const [tasks, allocations] = await Promise.all([
    // One query for the whole team: every task in this project, and open work elsewhere.
    prisma.task.findMany({
      relationLoadStrategy: "join",
      where: {
        AND: [
          tasksOf(userIds),
          { deletedAt: null, status: { not: "CANCELLED" } },
          { OR: [{ projectId }, ...(canSeeStaffing ? [{ project: currentProjects(actor), ...OPEN_TASK }] : [])] },
        ],
      },
      select: {
        projectId: true,
        status: true,
        dueDate: true,
        assigneeId: true,
        collaborators: { select: { userId: true } },
        feature: { select: { id: true, name: true } },
      },
    }),
    prisma.projectMember.groupBy({
      by: ["userId"],
      where: { userId: { in: userIds }, leftAt: null, project: { AND: [currentProjects(actor), UNFINISHED_PROJECT] } },
      _sum: { allocationPercent: true },
    }),
  ]);
  const totalAllocation = new Map(allocations.map((group) => [group.userId, group._sum.allocationPercent]));
  const today = utcToday();

  return members.map(({ userId, user, role, joinedAt, milestones, allocationPercent }) => {
    const own = tasks.filter(
      (task) => task.assigneeId === userId || task.collaborators.some((person) => person.userId === userId),
    );
    const open = own.filter((task) => !closedStatuses.has(task.status));
    const here = own.filter((task) => task.projectId === projectId);
    const features = new Map(here.flatMap(({ feature }): [string, NamedItem][] => (feature ? [[feature.id, feature]] : [])));
    return {
      user: toPerson(actor, user),
      isActive: user.deactivatedAt === null,
      isManager: project.managerId === userId,
      role,
      joinedAt: joinedAt.toISOString(),
      responsibilities: {
        milestones,
        features: [...features.values()],
        openTasks: open.filter((task) => task.projectId === projectId).length,
        totalTasks: here.length,
      },
      staffing: canSeeStaffing
        ? {
            allocationPercent,
            skills: user.skills.map(({ skill }) => skill),
            workload: {
              openTasks: open.length,
              overdueTasks: open.filter((task) => task.dueDate && task.dueDate < today).length,
              allocationPercent: totalAllocation.get(userId) ?? null,
            },
          }
        : null,
    };
  });
}

/** Someone who currently belongs to the project. Call it inside `changeProject`. */
async function findCurrentMember(tx: Db, projectId: string, userId: string) {
  const member = await tx.projectMember.findFirst({
    where: { projectId, userId, leftAt: null },
    select: { role: true, allocationPercent: true, joinedAt: true, user: { select: { name: true } } },
  });
  if (!member) throw memberNotFound();
  return member;
}

export async function addProjectMember(actor: Actor, projectId: string, input: AddProjectMemberInput): Promise<ProjectMember[]> {
  const { userId, role = "CONTRIBUTOR", allocationPercent = null } = input;
  const { organizationId } = actor;

  await changeProject(actor, projectId, "project:manage_members", async (tx) => {
    const user = await tx.user.findFirst({
      where: { id: userId, organizationId, deactivatedAt: null },
      select: { name: true },
    });
    if (!user) throw invalidField("userId", "Choose an active employee");
    if (await tx.projectMember.count({ where: { projectId, userId, leftAt: null } })) {
      throw conflict(`${user.name} is already in this project`, "userId");
    }
    // Someone who comes back gets their old row, because finished tasks still refer to it.
    await tx.projectMember.upsert({
      where: { projectId_userId: { projectId, userId } },
      create: { projectId, userId, organizationId, role, allocationPercent, joinedAt: new Date() },
      update: { leftAt: null, role, allocationPercent },
    });
    await recordActivity(tx, actor, { projectId }, [{ action: "MEMBER_ADDED", detail: user.name }]);
  });
  return listProjectMembers(actor, projectId);
}

export async function updateProjectMember(
  actor: Actor,
  projectId: string,
  userId: string,
  { role, allocationPercent }: UpdateProjectMemberInput,
): Promise<ProjectMember[]> {
  await changeProject(actor, projectId, "project:manage_members", async (tx) => {
    const member = await findCurrentMember(tx, projectId, userId);
    const next = { role: role ?? member.role, allocationPercent: allocationPercent === undefined ? member.allocationPercent : allocationPercent };
    if (next.role === member.role && next.allocationPercent === member.allocationPercent) return;
    await tx.projectMember.update({ where: { projectId_userId: { projectId, userId } }, data: next });
    await recordActivity(tx, actor, { projectId }, [{ action: "MEMBER_UPDATED", detail: member.user.name }]);
  });
  return listProjectMembers(actor, projectId);
}

/**
 * Ends a membership. The row stays, so finished work keeps its author. Unfinished tasks and milestones lose this
 * person, including tasks in the trash: restoring one must not bring back an assignee who has left.
 */
export async function removeProjectMember(actor: Actor, projectId: string, userId: string): Promise<void> {
  await changeProject(actor, projectId, "project:manage_members", async (tx, project) => {
    if (project.managerId === userId) throw conflict("Choose another project manager before removing this person");
    const member = await findCurrentMember(tx, projectId, userId);

    const affected = await tx.task.findMany({
      where: { projectId, ...OPEN_TASK, OR: [tasksOf([userId]), { reviewerId: userId }] },
      select: { id: true, status: true, assigneeId: true },
    });
    const taskIds = affected.map((task) => task.id);
    await tx.task.updateMany({
      where: { id: { in: taskIds }, assigneeId: userId },
      data: { assigneeId: null, updatedById: actor.userId },
    });
    await tx.taskCollaborator.deleteMany({ where: { taskId: { in: taskIds }, userId } });
    await tx.task.updateMany({
      where: { id: { in: taskIds }, reviewerId: userId },
      data: { reviewerId: null, updatedById: actor.userId },
    });
    await tx.subtask.updateMany({
      where: { projectId, ownerId: userId, status: { not: "COMPLETED" } },
      data: { ownerId: null, updatedById: actor.userId },
    });
    // "Assigned" needs an assignee, so tasks that nobody started go back to the backlog.
    const waiting = affected.filter((task) => task.status === "ASSIGNED" && task.assigneeId === userId).map((task) => task.id);
    await tx.task.updateMany({ where: { id: { in: waiting } }, data: { status: "BACKLOG" } });
    await tx.taskStatusHistory.createMany({
      data: waiting.map((taskId) => ({ taskId, fromStatus: "ASSIGNED" as const, toStatus: "BACKLOG" as const, changedById: actor.userId })),
    });
    await tx.milestone.updateMany({
      where: { projectId, ownerId: userId, status: { not: "COMPLETED" } },
      data: { ownerId: null, updatedById: actor.userId },
    });

    // The clocks of the API and the database differ slightly, and nobody can leave before they joined.
    const leftAt = new Date(Math.max(Date.now(), member.joinedAt.getTime()));
    await tx.projectMember.update({ where: { projectId_userId: { projectId, userId } }, data: { leftAt } });
    await tx.activity.createMany({
      data: [
        ...taskIds.map((taskId) => ({ projectId, taskId, actorId: actor.userId, action: "PEOPLE_CHANGED" as const })),
        ...waiting.map((taskId) => ({ projectId, taskId, actorId: actor.userId, action: "STATUS_CHANGED" as const, detail: "BACKLOG", previous: "ASSIGNED" })),
      ],
    });
    await recordActivity(tx, actor, { projectId }, [{ action: "MEMBER_REMOVED", detail: member.user.name }]);
  });
}
