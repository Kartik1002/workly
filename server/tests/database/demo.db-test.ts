// Tests that the public password of a demo company cannot be used to lock others out or to remove anything for good.

import request from "supertest";
import { afterAll, beforeAll, expect, it } from "vitest";

import { prisma } from "../../src/database/prisma.js";
import { cleanUpTrash } from "../../src/services/trash.service.js";
import { listProtectedRoutes } from "../list-routes.js";
import { isAllowedInDemo } from "../../src/middlewares/protect-demo.js";
import { app, createTestCompany, PASSWORD, signIn } from "./test-company.js";

let company: Awaited<ReturnType<typeof createTestCompany>>;
let admin: { id: string; email: string };
let cookie: string;
let taskId: string;
let otherTaskId: string;

beforeAll(async () => {
  company = await createTestCompany();
  await prisma.organization.update({ where: { id: company.organizationId }, data: { isDemo: true } });
  admin = await company.addUser("ADMIN");
  cookie = await signIn(admin.email);
  const project = await company.addProject("DEMO", admin.id, []);
  taskId = (await project.addTask()).id;
  otherTaskId = (await (await company.addProject("DEMO2", admin.id, [])).addTask()).id;
}, 60_000);
afterAll(async () => {
  await company.remove();
  await prisma.$disconnect();
});

const call = (method: "post" | "patch" | "put" | "delete", path: string, body: object = {}) =>
  request(app)[method](`/api/v1${path}`).set("Cookie", cookie).send(body);

it("refuses a new password, by the person and by an administrator", async () => {
  const body = { currentPassword: PASSWORD, newPassword: "another long password" };
  expect((await call("post", "/auth/change-password", body).expect(403)).body).toMatchObject({ error: { message: expect.stringContaining("shared demo") as string } });
  await call("patch", `/users/${admin.id}`, { password: "another long password" }).expect(403);
  await signIn(admin.email);
});

it("refuses every change outside the list, even to an administrator", async () => {
  const closed = listProtectedRoutes().flatMap(({ method, path }) => {
    const url = path.replace(/:\w+/g, taskId);
    return method === "get" || isAllowedInDemo(method.toUpperCase(), url) ? [] : [{ method, url }];
  });
  expect(closed.length).toBeGreaterThan(20);
  for (const { method, url } of closed) expect((await call(method, url)).text, `${method} ${url}`).toContain("shared demo");
});

it("lets visitors work on a task, and keeps what they delete", async () => {
  await call("patch", `/tasks/${taskId}`, { title: "Changed by a visitor" }).expect(200);
  await call("post", `/tasks/${taskId}/comments`, { body: "Hello", mentionIds: [] }).expect(201);
  await call("delete", `/tasks/${taskId}`).expect(200);
  await prisma.task.update({ where: { id: taskId }, data: { deletedAt: new Date("2026-01-01") } });
  expect((await cleanUpTrash(company.organizationId)).tasks).toBe(0);
  await call("post", `/tasks/${taskId}/restore`).expect(200);
});

it("lets visitors delete two tasks a day, also when they try several at once", async () => {
  // The test before this one used the first deletion.
  const answers = await Promise.all([taskId, otherTaskId].map((id) => call("delete", `/tasks/${id}`)));
  expect(answers.map(({ status }) => status).sort()).toEqual([200, 403]);
  expect(answers.find(({ status }) => status === 403)?.text).toContain("Only 2 tasks a day");
  expect(await prisma.task.count({ where: { id: { in: [taskId, otherTaskId] }, deletedAt: null } })).toBe(1);
});

it("lets visitors delete two comments a day, and starts again the next day", async () => {
  const { id: openTaskId } = await prisma.task.findFirstOrThrow({ where: { id: { in: [taskId, otherTaskId] }, deletedAt: null } });
  await prisma.comment.createMany({ data: ["One", "Two", "Three"].map((body) => ({ taskId: openTaskId, authorId: admin.id, body })) });
  const comments = await prisma.comment.findMany({ where: { taskId: openTaskId, body: { in: ["One", "Two", "Three"] } } });
  const [first, second, third] = comments.map(({ id }) => `/tasks/${openTaskId}/comments/${id}`) as [string, string, string];
  await call("delete", first).expect(200);
  await call("delete", second).expect(200);
  expect((await call("delete", third).expect(403)).text).toContain("Only 2 comments a day");

  const dayAgo = new Date(Date.now() - 25 * 60 * 60 * 1000);
  await prisma.activity.updateMany({ where: { action: "COMMENT_DELETED", project: { organizationId: company.organizationId } }, data: { createdAt: dayAgo } });
  await call("delete", third).expect(200);
});

it("tells the web app that it is a demo", async () => {
  const me = await request(app).get("/api/v1/auth/me").set("Cookie", cookie).expect(200);
  expect(me.body).toMatchObject({ data: { organization: { isDemo: true } } });
});
