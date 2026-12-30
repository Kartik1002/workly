import {
  type CreateFeatureInput,
  type CreateMilestoneInput,
  ERROR_CODES,
  type Feature,
  type Milestone,
  type TaskStatusKey,
  type UpdateFeatureInput,
  type UpdateMilestoneInput,
} from "@workly/shared";

import { type Db, prisma } from "../database/prisma.js";
import type { ActivityAction } from "../generated/prisma/enums.js";
import { calculateProgress } from "../policies/progress.js";
import type { Actor } from "../types/actor.js";
import { AppError, invalidField } from "../utils/app-error.js";
import { toDateOnly, utcToday } from "../utils/dates.js";
import { PERSON_FIELDS, toPerson } from "../utils/person.js";
import { isUniqueViolation } from "../utils/prisma-errors.js";
import { authorizeProject } from "./authorization.service.js";
import { changeProject, conflict, recordProjectActivity } from "./project-change.service.js";
import { ORIGINAL_DEADLINE } from "./projects.service.js";

/** Milestones, and the features (deliverables) that lead to them. */

function notFound(record: "Milestone" | "Feature"): AppError {
  return new AppError(404, ERROR_CODES.NOT_FOUND, `${record} not found.`);
}

/** Names are unique inside a project. */
async function withUniqueName<Result>(record: "milestone" | "feature", save: Promise<Result>): Promise<Result> {
  try {
    return await save;
  } catch (error) {
    throw isUniqueViolation(error) ? conflict(`This project already has a ${record} with this name`, "name", error) : error;
  }
}

// ---------- Milestones ----------

export async function listMilestones(actor: Actor, projectId: string): Promise<Milestone[]> {
  await authorizeProject(actor, projectId);
  const [milestones, tasks] = await Promise.all([
    prisma.milestone.findMany({
      relationLoadStrategy: "join",
      where: { projectId },
      select: {
        id: true,
        name: true,
        description: true,
        status: true,
        startDate: true,
        dueDate: true,
        completedOn: true,
        owner: { select: { user: { select: PERSON_FIELDS } } },
        features: { select: { id: true } },
        deadlineChanges: ORIGINAL_DEADLINE,
      },
      orderBy: [{ dueDate: "asc" }, { id: "asc" }],
    }),
    prisma.task.groupBy({
      by: ["milestoneId", "featureId", "status"],
      where: { projectId, deletedAt: null },
      _count: true,
    }),
  ]);

  return milestones.map(({ features, deadlineChanges, owner, startDate, dueDate, completedOn, ...milestone }) => {
    const featureIds = new Set(features.map((feature) => feature.id));
    const own = tasks.filter(
      (group) => group.milestoneId === milestone.id || (group.featureId !== null && featureIds.has(group.featureId)),
    );
    return {
      ...milestone,
      owner: owner && toPerson(actor, owner.user),
      startDate: startDate && toDateOnly(startDate),
      dueDate: toDateOnly(dueDate),
      originalDueDate: toDateOnly(deadlineChanges[0]?.newDate ?? dueDate),
      completedOn: completedOn && toDateOnly(completedOn),
      featureCount: features.length,
      progress: calculateProgress(own.map(({ status, _count }) => ({ status, count: _count }))),
    };
  });
}

async function getMilestone(actor: Actor, projectId: string, milestoneId: string): Promise<Milestone> {
  const milestone = (await listMilestones(actor, projectId)).find((item) => item.id === milestoneId);
  if (!milestone) throw notFound("Milestone");
  return milestone;
}

async function assertOwnerIsMember(tx: Db, projectId: string, ownerId: string | null | undefined): Promise<void> {
  if (ownerId && !(await tx.projectMember.count({ where: { projectId, userId: ownerId, leftAt: null } }))) {
    throw invalidField("ownerId", "Choose someone from the project team");
  }
}

/** The completion date exists exactly while the milestone is completed. */
function completionDate(isCompleted: boolean, given: string | undefined, current: Date | null): Date | null {
  if (!isCompleted) {
    if (given) throw invalidField("completedOn", "Only a completed milestone has a completion date");
    return null;
  }
  if (!given) return current ?? utcToday();
  // One day of room, because it can already be tomorrow where the person is.
  if (new Date(given) > utcToday(1)) throw invalidField("completedOn", "The completion date cannot be in the future");
  return new Date(given);
}

function assertDateOrder(startDate: Date | null, dueDate: Date): void {
  if (startDate && dueDate < startDate) throw invalidField("dueDate", "The due date must be on or after the start date");
}

export async function createMilestone(actor: Actor, projectId: string, input: CreateMilestoneInput): Promise<Milestone> {
  const { name, ownerId = null, status = "PLANNED", completedOn } = input;
  const description = input.description || null;
  const startDate = input.startDate ? new Date(input.startDate) : null;
  const dueDate = new Date(input.dueDate);
  assertDateOrder(startDate, dueDate);
  const audit = { createdById: actor.userId, updatedById: actor.userId };

  const id = await withUniqueName(
    "milestone",
    changeProject(actor, projectId, "milestone:manage", async (tx) => {
      await assertOwnerIsMember(tx, projectId, ownerId);
      const milestone = await tx.milestone.create({
        data: {
          projectId,
          name,
          description,
          status,
          ownerId,
          startDate,
          dueDate,
          completedOn: completionDate(status === "COMPLETED", completedOn, null),
          ...audit,
        },
        select: { id: true },
      });
      await tx.deadlineChangeHistory.create({
        data: { milestoneId: milestone.id, newDate: dueDate, changedById: actor.userId },
      });
      await recordProjectActivity(tx, actor, projectId, [{ action: "MILESTONE_ADDED", detail: name }]);
      return milestone.id;
    }),
  );
  return getMilestone(actor, projectId, id);
}

export async function updateMilestone(
  actor: Actor,
  projectId: string,
  milestoneId: string,
  input: UpdateMilestoneInput,
): Promise<Milestone> {
  await withUniqueName(
    "milestone",
    changeProject(actor, projectId, "milestone:manage", async (tx) => {
      const current = await tx.milestone.findFirst({ where: { id: milestoneId, projectId } });
      if (!current) throw notFound("Milestone");
      if (input.ownerId !== current.ownerId) await assertOwnerIsMember(tx, projectId, input.ownerId);

      const status = input.status ?? current.status;
      const startDate = input.startDate === undefined ? current.startDate : input.startDate === null ? null : new Date(input.startDate);
      const dueDate = input.dueDate ? new Date(input.dueDate) : current.dueDate;
      assertDateOrder(startDate, dueDate);
      if (dueDate.getTime() !== current.dueDate.getTime()) {
        if (!input.reason) throw invalidField("reason", "Say why the date changes");
        await tx.deadlineChangeHistory.create({
          data: { milestoneId, previousDate: current.dueDate, newDate: dueDate, reason: input.reason, changedById: actor.userId },
        });
      }

      const { name } = await tx.milestone.update({
        where: { id: milestoneId },
        data: {
          name: input.name ?? current.name,
          description: input.description === undefined ? current.description : input.description || null,
          ownerId: input.ownerId === undefined ? current.ownerId : input.ownerId,
          status,
          startDate,
          dueDate,
          completedOn: completionDate(status === "COMPLETED", input.completedOn, current.completedOn),
          updatedById: actor.userId,
        },
        select: { name: true },
      });
      let action: ActivityAction = "MILESTONE_UPDATED";
      if (status !== current.status && status === "COMPLETED") action = "MILESTONE_COMPLETED";
      else if (status !== current.status && current.status === "COMPLETED") action = "MILESTONE_REOPENED";
      await recordProjectActivity(tx, actor, projectId, [{ action, detail: name }]);
    }),
  );
  return getMilestone(actor, projectId, milestoneId);
}

/** Its features and tasks stay in the project, without a milestone. Tasks in the trash are unlinked as well. */
export async function deleteMilestone(actor: Actor, projectId: string, milestoneId: string): Promise<void> {
  await changeProject(actor, projectId, "milestone:manage", async (tx) => {
    const milestone = await tx.milestone.findFirst({ where: { id: milestoneId, projectId }, select: { name: true } });
    if (!milestone) throw notFound("Milestone");
    const unlink = { where: { milestoneId }, data: { milestoneId: null, updatedById: actor.userId } };
    await tx.feature.updateMany(unlink);
    await tx.task.updateMany(unlink);
    await tx.milestone.delete({ where: { id: milestoneId } });
    await recordProjectActivity(tx, actor, projectId, [{ action: "MILESTONE_DELETED", detail: milestone.name }]);
  });
}

// ---------- Features ----------

export async function listFeatures(actor: Actor, projectId: string): Promise<Feature[]> {
  await authorizeProject(actor, projectId);
  const features = await prisma.feature.findMany({
    relationLoadStrategy: "join",
    where: { projectId },
    select: {
      id: true,
      name: true,
      description: true,
      status: true,
      milestone: { select: { id: true, name: true } },
      project: { select: { key: true } },
      tasks: {
        where: { deletedAt: null },
        select: { id: true, number: true, title: true, status: true },
        orderBy: { number: "asc" },
      },
    },
    orderBy: [{ createdAt: "asc" }, { name: "asc" }],
  });
  return features.map(({ project, tasks, ...feature }) => ({
    ...feature,
    tasks: tasks.map(({ number, ...task }) => ({ ...task, key: `${project.key}-${number}` })),
    progress: calculateProgress(tasks.map(({ status }: { status: TaskStatusKey }) => ({ status, count: 1 }))),
  }));
}

async function getFeature(actor: Actor, projectId: string, featureId: string): Promise<Feature> {
  const feature = (await listFeatures(actor, projectId)).find((item) => item.id === featureId);
  if (!feature) throw notFound("Feature");
  return feature;
}

async function assertMilestoneInProject(tx: Db, projectId: string, milestoneId: string | null | undefined): Promise<void> {
  if (milestoneId && !(await tx.milestone.count({ where: { id: milestoneId, projectId } }))) {
    throw invalidField("milestoneId", "This milestone is not in the project");
  }
}

/** Makes these the feature's live tasks. A task has one feature or one direct milestone, so older links are replaced. */
async function setFeatureTasks(tx: Db, actor: Actor, projectId: string, featureId: string, taskIds: string[]): Promise<void> {
  const found = await tx.task.count({ where: { id: { in: taskIds }, projectId, deletedAt: null } });
  if (found !== taskIds.length) throw invalidField("taskIds", "One of these tasks is not in the project");

  const linked = await tx.task.findMany({ where: { featureId, deletedAt: null }, select: { id: true } });
  const before = new Set(linked.map((task) => task.id));
  const added = taskIds.filter((id) => !before.has(id));
  const removed = [...before].filter((id) => !taskIds.includes(id));
  await tx.task.updateMany({
    where: { id: { in: removed } },
    data: { featureId: null, updatedById: actor.userId },
  });
  await tx.task.updateMany({
    where: { id: { in: added } },
    data: { featureId, milestoneId: null, updatedById: actor.userId },
  });
  await tx.activity.createMany({
    data: [...added, ...removed].map((taskId) => ({ projectId, taskId, actorId: actor.userId, action: "DETAILS_EDITED" as const })),
  });
}

export async function createFeature(actor: Actor, projectId: string, input: CreateFeatureInput): Promise<Feature> {
  const { name, status = "PLANNED", milestoneId = null, taskIds = [] } = input;
  const id = await withUniqueName(
    "feature",
    changeProject(actor, projectId, "milestone:manage", async (tx) => {
      await assertMilestoneInProject(tx, projectId, milestoneId);
      const feature = await tx.feature.create({
        data: {
          projectId,
          name,
          description: input.description || null,
          status,
          milestoneId,
          createdById: actor.userId,
          updatedById: actor.userId,
        },
        select: { id: true },
      });
      await setFeatureTasks(tx, actor, projectId, feature.id, taskIds);
      await recordProjectActivity(tx, actor, projectId, [{ action: "FEATURE_ADDED", detail: name }]);
      return feature.id;
    }),
  );
  return getFeature(actor, projectId, id);
}

export async function updateFeature(
  actor: Actor,
  projectId: string,
  featureId: string,
  { taskIds, ...input }: UpdateFeatureInput,
): Promise<Feature> {
  await withUniqueName(
    "feature",
    changeProject(actor, projectId, "milestone:manage", async (tx) => {
      const current = await tx.feature.findFirst({ where: { id: featureId, projectId } });
      if (!current) throw notFound("Feature");
      await assertMilestoneInProject(tx, projectId, input.milestoneId);
      const { name } = await tx.feature.update({
        where: { id: featureId },
        data: {
          name: input.name ?? current.name,
          description: input.description === undefined ? current.description : input.description || null,
          status: input.status ?? current.status,
          milestoneId: input.milestoneId === undefined ? current.milestoneId : input.milestoneId,
          updatedById: actor.userId,
        },
        select: { name: true },
      });
      if (taskIds) await setFeatureTasks(tx, actor, projectId, featureId, taskIds);
      await recordProjectActivity(tx, actor, projectId, [{ action: "FEATURE_UPDATED", detail: name }]);
    }),
  );
  return getFeature(actor, projectId, featureId);
}

/** Its tasks stay in the project, without a feature. */
export async function deleteFeature(actor: Actor, projectId: string, featureId: string): Promise<void> {
  await changeProject(actor, projectId, "milestone:manage", async (tx) => {
    const feature = await tx.feature.findFirst({ where: { id: featureId, projectId }, select: { name: true } });
    if (!feature) throw notFound("Feature");
    await tx.task.updateMany({ where: { featureId }, data: { featureId: null, updatedById: actor.userId } });
    await tx.feature.delete({ where: { id: featureId } });
    await recordProjectActivity(tx, actor, projectId, [{ action: "FEATURE_DELETED", detail: feature.name }]);
  });
}
