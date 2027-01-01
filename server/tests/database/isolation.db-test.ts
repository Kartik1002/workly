// Tests that one company can never reach another one's data, on every route.

import { randomUUID } from "node:crypto";

import { taskPageSchema } from "@workly/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { prisma } from "../../src/database/prisma.js";
import { listProtectedRoutes } from "../list-routes.js";
import { app, createTestCompany, signIn } from "./test-company.js";

/**
 * Calls every route that names a record, as the administrator of another company: the strongest role there is, with IDs
 * that really exist. Anything but "not found" would show that a check is missing.
 */

type Company = Awaited<ReturnType<typeof createTestCompany>>;
let company: Company;
let other: Company;
let foreignAdmin: string;
let ids: Record<string, string>;

const routes = listProtectedRoutes().filter(({ path }) => path.includes(":"));
const DATE = "2026-05-01";
/** Valid input, so that nothing is refused for its shape before access is checked. */
const BODIES: Record<string, object> = {
  "patch /skills/:skillId": { name: "Taken over" },
  "patch /notifications/:notificationId": { isRead: true },
  "put /roles/:roleId/permissions": { permissions: [] },
  "patch /projects/:projectId": { name: "Taken over" },
  "post /projects/:projectId/members": { userId: randomUUID() },
  "patch /projects/:projectId/members/:userId": { role: "CONTRIBUTOR" },
  "post /projects/:projectId/milestones": { name: "Taken over", dueDate: DATE },
  "patch /projects/:projectId/milestones/:milestoneId": { name: "Taken over" },
  "post /projects/:projectId/features": { name: "Taken over" },
  "patch /projects/:projectId/features/:featureId": { name: "Taken over" },
  "patch /tasks/:taskId": { title: "Taken over" },
  "post /tasks/:taskId/purge": { confirmation: "DELETE" },
  "post /tasks/:taskId/subtasks": { title: "Taken over" },
  "patch /tasks/:taskId/subtasks/:subtaskId": { title: "Taken over" },
  "post /tasks/:taskId/blockers": { blockerId: randomUUID() },
  "post /tasks/:taskId/time": { minutes: 60, workedOn: DATE },
  "post /tasks/:taskId/comments": { body: "Taken over", mentionIds: [] },
  "patch /tasks/:taskId/comments/:commentId": { body: "Taken over", mentionIds: [] },
  "patch /users/:userId": { name: "Taken over" },
};

/** Everything in the company, to prove that nothing changed. */
async function snapshot(organizationId: string) {
  const inCompany = { project: { organizationId } };
  const byId = { orderBy: { id: "asc" } } as const;
  return Promise.all([
    prisma.project.findMany({ where: { organizationId }, ...byId }),
    prisma.milestone.findMany({ where: inCompany, ...byId }),
    prisma.feature.findMany({ where: inCompany, ...byId }),
    prisma.task.findMany({ where: inCompany, include: { subtasks: true, blockers: true, timeEntries: true, comments: true, attachments: true, notifications: true }, ...byId }),
    prisma.projectMember.findMany({ where: { organizationId }, orderBy: [{ projectId: "asc" }, { userId: "asc" }] }),
    prisma.user.findMany({ where: { organizationId }, ...byId }),
    prisma.skill.findMany({ where: { organizationId }, ...byId }),
    prisma.invitation.findMany({ where: { organizationId }, ...byId }),
    prisma.role.findMany({ where: { organizationId }, include: { permissions: { orderBy: { permissionId: "asc" } } }, ...byId }),
  ]);
}

beforeAll(async () => {
  company = await createTestCompany();
  other = await createTestCompany();
  foreignAdmin = await signIn((await other.addUser("ADMIN")).email);

  const { organizationId, roleIds } = company;
  const owner = (await company.addUser("ADMIN")).id;
  const project = await company.addProject("SAFE", owner, []);
  const by = { createdById: owner, updatedById: owner };
  const projectId = project.id;
  const milestone = await prisma.milestone.create({ data: { projectId, name: "Beta", dueDate: new Date(DATE), ...by } });
  const feature = await prisma.feature.create({ data: { projectId, name: "Search", description: "", ...by } });
  const task = await project.addTask();
  const subtask = await prisma.subtask.create({ data: { taskId: task.id, projectId, title: "Step", position: 0, ...by } });
  const blocker = await project.addTask();
  await prisma.taskDependency.create({ data: { taskId: task.id, blockerId: blocker.id, projectId, createdById: owner } });
  const timeEntry = await prisma.timeEntry.create({ data: { taskId: task.id, projectId, userId: owner, minutes: 30, workedOn: new Date(DATE) } });
  const comment = await prisma.comment.create({ data: { taskId: task.id, authorId: owner, body: "Private" } });
  const attachment = await prisma.attachment.create({
    data: { taskId: task.id, fileName: "a.txt", mimeType: "text/plain", sizeBytes: 1, storageKey: `${organizationId}/test/${randomUUID()}`, uploadedById: owner },
  });
  const skill = await prisma.skill.create({ data: { organizationId, name: "Secret skill" } });
  const invitation = await prisma.invitation.create({
    data: { organizationId, email: `${randomUUID()}@test.example`, name: "New", jobTitle: "Test", roleId: roleIds.VIEWER, tokenHash: randomUUID(), invitedById: owner, expiresAt: new Date(Date.now() + 86_400_000) },
  });
  const notification = await prisma.notification.create({ data: { recipientId: owner, projectId, taskId: task.id, type: "ASSIGNED", title: "Private", description: "Private" } });
  await prisma.userAvatar.create({ data: { userId: owner, mimeType: "image/png", data: new Uint8Array([1]) } });
  ids = {
    projectId,
    taskId: task.id,
    userId: owner,
    milestoneId: milestone.id,
    featureId: feature.id,
    subtaskId: subtask.id,
    blockerId: blocker.id,
    timeEntryId: timeEntry.id,
    commentId: comment.id,
    attachmentId: attachment.id,
    skillId: skill.id,
    invitationId: invitation.id,
    notificationId: notification.id,
    roleId: roleIds.DEVELOPER,
  };
}, 120_000);

afterAll(async () => {
  await company.remove();
  await other.remove();
  await prisma.$disconnect();
});

describe("another company", () => {
  it("finds nothing behind any route that names a record, and changes nothing", async () => {
    const before = await snapshot(company.organizationId);
    const answers: Record<string, number> = {};
    for (const { method, path } of routes) {
      const url = path.replace(/:(\w+)/g, (_match, name: string) => {
        const id = ids[name];
        if (!id) throw new Error(`Add an example of :${name} to this test.`);
        return id;
      });
      const pending = request(app)[method](`/api/v1${url}`).set("Cookie", foreignAdmin);
      const isUpload = path.endsWith("/attachments") && method === "post";
      const isPicture = path.endsWith("/avatar") && method === "put";
      const response = isUpload
        ? await pending.query({ fileName: "a.txt" }).set("Content-Type", "application/octet-stream").send(Buffer.from("x"))
        : isPicture
          ? await pending.set("Content-Type", "image/png").send(Buffer.from("\x89PNG\r\n\x1a\n", "latin1"))
          : await pending.send(BODIES[`${method} ${path}`]);
      answers[`${method} ${path}`] = response.status;
    }
    expect(Object.entries(answers).filter(([, status]) => status !== 404)).toEqual([]);
    expect(await snapshot(company.organizationId)).toEqual(before);
  }, 120_000);

  it("cannot attach its own records to foreign ones", async () => {
    const mine = await other.addProject("MINE", (await other.addUser("ADMIN", "owner")).id, []);
    const create = (input: object) => request(app).post("/api/v1/tasks").set("Cookie", foreignAdmin).send({ projectId: mine.id, title: "Borrowed", ...input });
    for (const input of [{ assigneeId: ids.userId }, { featureId: ids.featureId }, { milestoneId: ids.milestoneId }, { collaboratorIds: [ids.userId] }]) {
      expect((await create(input)).status).toBe(400);
    }
    expect((await create({ projectId: ids.projectId })).status).toBe(404);
  });
});

describe("hostile input", () => {
  it.each(["' OR '1'='1", "'; DROP TABLE tasks; --", "%", "_", "\\", "\u0000"])("treats %j as text", async (search) => {
    const response = await request(app).get("/api/v1/tasks").query({ search }).set("Cookie", foreignAdmin);
    expect(response.status).toBeLessThan(500);
    if (response.status === 200) expect(taskPageSchema.parse((response.body as { data: unknown }).data).total).toBe(0);
  });

  it("ignores a role or company that the browser sends", async () => {
    const me = await request(app).get("/api/v1/auth/me").set("Cookie", foreignAdmin).set("X-Role", "ADMIN").query({ organizationId: company.organizationId });
    expect((me.body as { data: { organization: { id: string } } }).data.organization.id).toBe(other.organizationId);
    const project = await request(app)
      .post("/api/v1/projects")
      .set("Cookie", foreignAdmin)
      .send({ organizationId: company.organizationId, key: "EVIL", name: "Evil", client: "x", managerId: ids.userId, startDate: DATE, endDate: DATE });
    expect(project.status).toBe(400);
  });
});
