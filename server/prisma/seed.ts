// Fills a development database with three sample companies. Safe to run again. Never for production.

import "./assert-development.mjs";

import { randomUUID } from "node:crypto";

import { newPasswordSchema } from "@workly/shared";

import { env } from "../src/config/env.js";
import { type Db, prisma } from "../src/database/prisma.js";
import type { Prisma } from "../src/generated/prisma/client.js";
import { type ProjectRole, TaskStatus } from "../src/generated/prisma/enums.js";
import { NORTHBEAM, type SampleCompany, type SeedDeadlineRevision, type SeedTask, SMALL_COMPANY } from "./seed-data.js";
import { KAVERI } from "./seed-data-india.js";
import { createOrganization, syncPermissions } from "../src/services/organization.service.js";
import { hashPassword } from "../src/services/password.service.js";
import { storeFile } from "../src/services/storage.service.js";
import { detectAttachmentType } from "../src/utils/file-type.js";

/**
 * Adds the sample companies that the database does not have yet, and changes nothing else.
 */

const HOUR_MS = 3_600_000;
const STATUS_ORDER = Object.values(TaskStatus);
const now = new Date();

const hoursAgo = (hours: number): Date => new Date(now.getTime() - hours * HOUR_MS);
const daysAgo = (days: number): Date => hoursAgo(days * 24);

/** A calendar date for a DATE column, which Prisma reads and writes as midnight UTC. */
function dateFromToday(offset: number): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset));
}

/** Lookup that fails loudly, so a typing mistake in the sample data cannot become a missing link. */
function lookup<V>(label: string, entries: Iterable<readonly [string, V]>): (key: string) => V {
  const map = new Map(entries);
  return (key) => {
    const value = map.get(key);
    if (value === undefined) throw new Error(`Seed data refers to an unknown ${label}: "${key}".`);
    return value;
  };
}

function readSeedPassword(): string {
  const result = newPasswordSchema.safeParse(process.env.SEED_USER_PASSWORD);
  if (!result.success) {
    throw new Error("Set SEED_USER_PASSWORD in server/.env to at least 12 characters. Every sample user gets it.");
  }
  return result.data;
}

function projectRole(jobTitle: string): ProjectRole {
  if (jobTitle.startsWith("QA")) return "TESTER";
  if (jobTitle.includes("Designer")) return "DESIGNER";
  if (/Developer|Engineer/.test(jobTitle)) return "DEVELOPER";
  return "CONTRIBUTOR";
}

/** Finished tasks were completed the day before they were due. */
function completionDate(task: SeedTask): Date | null {
  return task.status === "COMPLETED" && task.dueDay !== null ? daysAgo(-task.dueDay + 1) : null;
}

/** The statuses a task passed through, spread evenly between its creation and its latest change. */
function statusSteps(task: SeedTask, index: number): { from: TaskStatus | null; to: TaskStatus; at: Date }[] {
  const start = daysAgo(-task.createdDay).getTime();
  const end = completionDate(task)?.getTime() ?? Math.max(hoursAgo(4 + index * 5).getTime(), (start + now.getTime()) / 2);
  const path = STATUS_ORDER.slice(0, STATUS_ORDER.indexOf(task.status) + 1).filter((status) => status !== "BLOCKED");

  return path.map((to, step) => ({
    from: path[step - 1] ?? null,
    to,
    at: new Date(step === 0 ? start : start + ((end - start) * step) / (path.length - 1)),
  }));
}

/** Uploads the sample attachments. Without file storage there are none, because each row must have its file. */
async function storeSampleFiles(organizationId: string, files: SampleCompany["attachments"]) {
  if (!env.STORAGE_BUCKET) {
    console.log("File storage is not configured, so the sample tasks get no attachments.");
    return [];
  }
  return Promise.all(
    files.map(async ({ content, ...file }) => {
      const data = Buffer.from(content);
      const mimeType = detectAttachmentType(file.fileName, data);
      if (!mimeType) throw new Error(`${file.fileName} is not an accepted type of file.`);
      const storageKey = `${organizationId}/sample/${randomUUID()}`;
      await storeFile(storageKey, data, mimeType);
      return { ...file, mimeType, sizeBytes: data.length, storageKey };
    }),
  );
}

/** Everyone may know the password of a sample company, so the API protects it. */
async function markAsDemo(tx: Db, organizationId: string): Promise<void> {
  await tx.organization.update({ where: { id: organizationId }, data: { isDemo: true }, select: { id: true } });
}

async function seedCompany(tx: Db, company: SampleCompany, passwordHash: string): Promise<void> {
  // ---------- Company and people ----------
  await syncPermissions(tx);
  const { organizationId, roleIds } = await createOrganization(tx, company.name, company.timeZone);
  await markAsDemo(tx, organizationId);
  const departments = await tx.department.createManyAndReturn({
    data: company.departments.map((name) => ({ organizationId, name })),
  });
  const departmentId = lookup("department", departments.map((item) => [item.name, item.id]));
  const userId = lookup("user", company.users.map((user) => [user.ref, randomUUID()]));
  const adminRef = company.users.find((user) => user.role === "ADMIN")?.ref ?? "";
  const adminId = userId(adminRef);

  await tx.user.createMany({
    data: company.users.map((user) => ({
      id: userId(user.ref),
      organizationId,
      passwordHash,
      email: user.email,
      name: user.name,
      jobTitle: user.jobTitle,
      location: user.location,
      bio: user.bio,
      joinedAt: new Date(user.joinedAt),
      roleId: roleIds[user.role],
      departmentId: departmentId(user.department),
      createdById: user.ref === adminRef ? null : adminId,
      updatedById: user.ref === adminRef ? null : adminId,
    })),
  });

  const skills = await tx.skill.createManyAndReturn({
    data: [...new Set(company.users.flatMap((user) => user.skills))].map((name) => ({ organizationId, name })),
  });
  const skillId = lookup("skill", skills.map((skill) => [skill.name, skill.id]));
  await tx.userSkill.createMany({
    data: company.users.flatMap((user) => user.skills.map((name) => ({ organizationId, userId: userId(user.ref), skillId: skillId(name) }))),
  });

  // ---------- Projects ----------
  const projects = company.projects.map((project) => ({
    ...project,
    id: randomUUID(),
    managerId: userId(project.manager),
    createdAt: daysAgo(-Math.min(project.startDay, 0) + 7),
  }));
  const projectByKey = lookup("project", projects.map((project) => [project.key, project]));
  const jobTitle = lookup("user", company.users.map((user) => [user.ref, user.jobTitle]));

  await tx.project.createMany({
    data: projects.map((project) => ({
      id: project.id,
      organizationId,
      key: project.key,
      name: project.name,
      client: project.client,
      description: project.description,
      status: project.status,
      startDate: dateFromToday(project.startDay),
      endDate: dateFromToday(project.endDay),
      forecastDate: project.forecast ? dateFromToday(project.forecast.day) : null,
      priority: project.priority,
      nextTaskNumber: company.tasks.filter((task) => task.project === project.key).length + 1,
      managerId: project.managerId,
      createdById: adminId,
      updatedById: adminId,
      createdAt: project.createdAt,
    })),
  });
  await tx.projectMember.createMany({
    data: projects.flatMap((project) =>
      [project.manager, ...project.members].map((ref) => ({
        organizationId,
        projectId: project.id,
        userId: userId(ref),
        role: projectRole(jobTitle(ref)),
        allocationPercent: project.allocation?.[ref] ?? null,
        joinedAt: project.createdAt,
      })),
    ),
  });

  // Names are unique per project, and in this sample across all projects.
  const milestoneId = lookup("milestone", company.milestones.map((item) => [item.name, randomUUID()]));
  const featureId = lookup("feature", company.features.map((item) => [item.name, randomUUID()]));
  const ownedBy = (key: string) => {
    const { id, managerId, createdAt } = projectByKey(key);
    return { projectId: id, createdById: managerId, updatedById: managerId, createdAt };
  };

  await tx.milestone.createMany({
    data: company.milestones.map(({ project, name, status, owner, startDay, dueDay }) => ({
      id: milestoneId(name),
      name,
      status,
      ownerId: userId(owner),
      startDate: dateFromToday(startDay),
      dueDate: dateFromToday(dueDay),
      completedOn: status === "COMPLETED" ? dateFromToday(dueDay) : null,
      ...ownedBy(project),
    })),
  });
  await tx.feature.createMany({
    data: company.features.map(({ project, milestone, name, status }) => ({
      id: featureId(name),
      name,
      status,
      milestoneId: milestoneId(milestone),
      ...ownedBy(project),
    })),
  });

  // ---------- Tasks ----------
  const tasks = company.tasks.map((task, index) => {
    const project = projectByKey(task.project);
    const [assignee, ...collaborators] = task.people;
    return {
      ...task,
      id: randomUUID(),
      projectId: project.id,
      managerId: project.managerId,
      number: company.tasks.slice(0, index).filter((other) => other.project === task.project).length + 1,
      assigneeId: assignee ? userId(assignee) : null,
      collaboratorIds: collaborators.map(userId),
      createdAt: daysAgo(-task.createdDay),
      steps: statusSteps(task, index),
    };
  });
  const taskByTitle = lookup("task", tasks.map((task) => [task.title, task]));

  await tx.task.createMany({
    data: tasks.map((task) => ({
      id: task.id,
      projectId: task.projectId,
      number: task.number,
      title: task.title,
      description: task.description,
      type: task.type ?? "TASK",
      status: task.status,
      priority: task.priority,
      estimateMinutes: task.estimateHours ? task.estimateHours * 60 : null,
      reviewerId: task.reviewer ? userId(task.reviewer) : null,
      startDate: task.status === "BACKLOG" ? null : dateFromToday(task.createdDay + 1),
      dueDate: task.dueDay === null ? null : dateFromToday(task.dueDay),
      completedAt: completionDate(task),
      assigneeId: task.assigneeId,
      milestoneId: task.milestone ? milestoneId(task.milestone) : null,
      featureId: task.feature ? featureId(task.feature) : null,
      createdById: task.managerId,
      updatedById: task.deleted ? userId(task.deleted.by) : (task.assigneeId ?? task.managerId),
      deletedAt: task.deleted ? daysAgo(task.deleted.daysAgo) : null,
      deletedById: task.deleted ? userId(task.deleted.by) : null,
      createdAt: task.createdAt,
    })),
  });
  await tx.taskCollaborator.createMany({
    data: tasks.flatMap((task) =>
      task.collaboratorIds.map((id) => ({ taskId: task.id, projectId: task.projectId, userId: id })),
    ),
  });
  await tx.subtask.createMany({
    data: Object.entries(company.subtasks).flatMap(([title, subtasks]) => {
      const task = taskByTitle(title);
      const authorId = task.assigneeId ?? task.managerId;
      return subtasks.map(({ title: name, isCompleted }, position) => ({
        title: name,
        status: isCompleted ? ("COMPLETED" as const) : ("TODO" as const),
        ownerId: task.assigneeId,
        taskId: task.id,
        projectId: task.projectId,
        position,
        createdById: authorId,
        updatedById: authorId,
        createdAt: task.createdAt,
      }));
    }),
  });
  await tx.comment.createMany({
    data: company.comments.map((comment) => ({
      taskId: taskByTitle(comment.task).id,
      authorId: userId(comment.author),
      body: comment.body,
      createdAt: hoursAgo(comment.hoursAgo),
      // Not edited.
      updatedAt: hoursAgo(comment.hoursAgo),
    })),
  });
  const storedFiles = await storeSampleFiles(organizationId, company.attachments);
  await tx.attachment.createMany({
    data: storedFiles.map((file) => ({
      taskId: taskByTitle(file.task).id,
      fileName: file.fileName,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
      storageKey: file.storageKey,
      uploadedById: userId(file.by),
      createdAt: hoursAgo(file.hoursAgo),
    })),
  });

  // ---------- History ----------
  await tx.taskStatusHistory.createMany({
    data: tasks.flatMap((task) =>
      task.steps.map((step, index) => ({
        taskId: task.id,
        fromStatus: step.from,
        toStatus: step.to,
        // The manager plans and assigns; the assignee moves the work forward.
        changedById: index < 2 ? task.managerId : (task.assigneeId ?? task.managerId),
        createdAt: step.at,
      })),
    ),
  });

  /** The original deadline, followed by the revision if there was one. */
  const deadlineRows = (
    target: { taskId: string } | { milestoneId: string } | { projectId: string },
    matches: (revised: SeedDeadlineRevision["target"]) => boolean,
    currentDay: number,
    changedById: string,
    createdAt: Date,
  ): Prisma.DeadlineChangeHistoryCreateManyInput[] => {
    const revision = company.deadlineRevisions.find((item) => matches(item.target));
    const original = dateFromToday(revision?.originalDay ?? currentDay);
    const first = { ...target, previousDate: null, newDate: original, changedById, createdAt };
    if (!revision) return [first];
    return [
      first,
      {
        ...target,
        previousDate: original,
        newDate: dateFromToday(currentDay),
        reason: revision.reason,
        changedById,
        createdAt: daysAgo(revision.changedDaysAgo),
      },
    ];
  };

  const taskDeadlines = tasks.flatMap((task) =>
    task.dueDay === null
      ? []
      : deadlineRows({ taskId: task.id }, (t) => "task" in t && t.task === task.title, task.dueDay, task.managerId, task.createdAt),
  );
  await tx.deadlineChangeHistory.createMany({
    data: [
      ...taskDeadlines,
      ...company.milestones.flatMap((item) => {
        const { managerId, createdAt } = projectByKey(item.project);
        const target = { milestoneId: milestoneId(item.name) };
        return deadlineRows(target, (t) => "milestone" in t && t.milestone === item.name, item.dueDay, managerId, createdAt);
      }),
      ...projects.flatMap((project) =>
        deadlineRows({ projectId: project.id }, (t) => "project" in t && t.project === project.key, project.endDay, adminId, project.createdAt),
      ),
      ...projects.flatMap(({ id, forecast, managerId }) =>
        forecast
          ? [{ projectId: id, kind: "FORECAST" as const, newDate: dateFromToday(forecast.day), reason: forecast.reason, changedById: managerId, createdAt: daysAgo(2) }]
          : [],
      ),
    ],
  });

  const projectIdOfTask = lookup("task", tasks.map((task) => [task.id, task.projectId]));
  const activities: Prisma.ActivityCreateManyInput[] = [
    ...projects.map((project) => ({
      projectId: project.id,
      actorId: adminId,
      action: "CREATED" as const,
      createdAt: project.createdAt,
    })),
    ...tasks.flatMap((task): Prisma.ActivityCreateManyInput[] => {
      const subject = { projectId: task.projectId, taskId: task.id };
      return [
        { ...subject, actorId: task.managerId, action: "CREATED", createdAt: task.createdAt },
        ...task.steps.slice(1).map((step, index) => ({
          ...subject,
          actorId: index === 0 ? task.managerId : (task.assigneeId ?? task.managerId),
          action: step.to === "COMPLETED" ? ("COMPLETED" as const) : ("STATUS_CHANGED" as const),
          detail: step.to,
          previous: step.from,
          createdAt: step.at,
        })),
        ...(task.deleted
          ? [
              {
                ...subject,
                actorId: userId(task.deleted.by),
                action: "DELETED" as const,
                createdAt: daysAgo(task.deleted.daysAgo),
              },
            ]
          : []),
      ];
    }),
    ...taskDeadlines
      .filter((row) => row.previousDate && row.taskId && row.newDate instanceof Date)
      .map((row) => ({
        projectId: projectIdOfTask(row.taskId ?? ""),
        taskId: row.taskId,
        actorId: row.changedById,
        action: "DUE_DATE_CHANGED" as const,
        detail: row.newDate instanceof Date ? row.newDate.toISOString().slice(0, 10) : null,
        previous: row.previousDate instanceof Date ? row.previousDate.toISOString().slice(0, 10) : null,
        createdAt: row.createdAt,
      })),
    ...company.comments.map((comment) => ({
      projectId: taskByTitle(comment.task).projectId,
      taskId: taskByTitle(comment.task).id,
      actorId: userId(comment.author),
      action: "COMMENTED" as const,
      createdAt: hoursAgo(comment.hoursAgo),
    })),
    ...storedFiles.map((file) => ({
      projectId: taskByTitle(file.task).projectId,
      taskId: taskByTitle(file.task).id,
      actorId: userId(file.by),
      action: "ATTACHMENT_ADDED" as const,
      detail: file.fileName,
      createdAt: hoursAgo(file.hoursAgo),
    })),
  ];
  await tx.activity.createMany({ data: activities });

  const nameOf = lookup("user", company.users.map((user) => [user.ref, user.name]));
  await tx.notification.createMany({
    data: company.notifications.map((item) => {
      const task = taskByTitle(item.task);
      return {
        recipientId: userId(item.to),
        actorId: userId(item.from),
        projectId: task.projectId,
        taskId: task.id,
        type: item.type,
        title: `${nameOf(item.from)} ${item.title}`,
        description: `${task.project}-${task.number} ${task.title}`,
        readAt: item.isRead ? hoursAgo(item.hoursAgo / 2) : null,
        createdAt: hoursAgo(item.hoursAgo),
      };
    }),
  });
}

/** Enough to test that companies are separate. */
async function seedSmallCompany(tx: Db, passwordHash: string): Promise<void> {
  const { name, admin, project } = SMALL_COMPANY;
  await syncPermissions(tx);
  const { organizationId, roleIds } = await createOrganization(tx, name);
  await markAsDemo(tx, organizationId);
  const { id: adminId } = await tx.user.create({
    data: { ...admin, organizationId, passwordHash, joinedAt: dateFromToday(-400), roleId: roleIds.ADMIN },
  });
  const audit = { createdById: adminId, updatedById: adminId };
  const { id: projectId } = await tx.project.create({
    data: {
      organizationId,
      key: project.key,
      name: project.name,
      client: project.client,
      description: "",
      startDate: dateFromToday(-10),
      endDate: dateFromToday(60),
      nextTaskNumber: 2,
      managerId: adminId,
      ...audit,
    },
  });
  await tx.projectMember.create({ data: { organizationId, projectId, userId: adminId } });
  await tx.deadlineChangeHistory.create({ data: { projectId, newDate: dateFromToday(60), changedById: adminId } });
  const task = await tx.task.create({ data: { projectId, number: 1, title: project.task, ...audit } });
  await tx.taskStatusHistory.create({ data: { taskId: task.id, toStatus: "BACKLOG", changedById: adminId } });
  await tx.activity.createMany({
    data: [
      { projectId, actorId: adminId, action: "CREATED" },
      { projectId, taskId: task.id, actorId: adminId, action: "CREATED" },
    ],
  });
}

const passwordHash = await hashPassword(readSeedPassword());

const companies = [
  ...[NORTHBEAM, KAVERI].map((company) => ({
    name: company.name,
    emails: company.users.map((user) => user.email),
    add: (tx: Db) => seedCompany(tx, company, passwordHash),
  })),
  { name: SMALL_COMPANY.name, emails: [SMALL_COMPANY.admin.email], add: (tx: Db) => seedSmallCompany(tx, passwordHash) },
];

try {
  for (const { name, emails, add } of companies) {
    // One transaction for each company: a failure part-way leaves nothing of it behind.
    const isAdded = await prisma.$transaction(
      async (tx) => {
        if ((await tx.user.count({ where: { email: { in: emails } } })) > 0) return false;
        await add(tx);
        return true;
      },
      { maxWait: 15_000, timeout: 60_000 },
    );
    console.log(isAdded ? `Added ${name}.` : `${name} already exists, so nothing was added.`);
  }
  console.log("Sign in with any sample email and SEED_USER_PASSWORD.");
} finally {
  await prisma.$disconnect();
}
