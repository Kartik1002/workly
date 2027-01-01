// Tests that open pages learn about every change they can show, and about nothing else.

import { changesSchema } from "@workly/shared";
import request from "supertest";
import { afterAll, beforeAll, expect, it } from "vitest";

import { prisma } from "../../src/database/prisma.js";
import { app, createTestCompany, signIn } from "./test-company.js";

let company: Awaited<ReturnType<typeof createTestCompany>>;
let manager: string;
let developer: string;
let developerId: string;
let projectId: string;
let hiddenProjectId: string;
let taskId: string;

beforeAll(async () => {
  company = await createTestCompany();
  const boss = await company.addUser("PROJECT_MANAGER");
  const worker = await company.addUser("DEVELOPER");
  developerId = worker.id;
  [manager, developer] = [await signIn(boss.email), await signIn(worker.email)];
  const project = await company.addProject("LIVE", boss.id, [developerId]);
  projectId = project.id;
  taskId = (await project.addTask()).id;
  // The helper numbers its tasks itself, so the API must not start at 1 as well.
  await prisma.project.update({ where: { id: projectId }, data: { nextTaskNumber: 2 } });
  hiddenProjectId = (await company.addProject("HIDE", boss.id, [])).id;
}, 60_000);
afterAll(async () => {
  await company.remove();
  await prisma.$disconnect();
});

const changes = async (cookie = developer) =>
  changesSchema.parse(((await request(app).get("/api/v1/changes").set("Cookie", cookie).expect(200)).body as { data: unknown }).data);
const send = (method: "post" | "patch", path: string, body: object, status: number) =>
  request(app)[method](`/api/v1${path}`).set("Cookie", manager).send(body).expect(status);

it("stays the same while nothing happens", async () => {
  expect(await changes()).toEqual(await changes());
});

it("differs after every kind of change in the project", async () => {
  const seen = [(await changes()).projects];
  const steps: (() => PromiseLike<unknown>)[] = [
    () => send("patch", `/tasks/${taskId}`, { title: "New title" }, 200),
    () => send("post", `/tasks/${taskId}/comments`, { body: "Hello", mentionIds: [] }, 201),
    () => send("post", `/tasks/${taskId}/subtasks`, { title: "Step" }, 201),
    () => send("post", "/tasks", { projectId, title: "Another task" }, 201),
    () => send("patch", `/projects/${projectId}`, { name: "Renamed" }, 200),
    () => send("patch", `/projects/${projectId}/members/${developerId}`, { allocationPercent: 50 }, 200),
  ];
  for (const step of steps) {
    await step();
    seen.push((await changes()).projects);
  }
  expect(new Set(seen).size).toBe(seen.length);
});

it("does not differ after a refused change, or one in a project the person is not in", async () => {
  const before = await changes();
  await send("patch", `/tasks/${taskId}`, { assigneeId: hiddenProjectId }, 400);
  await send("patch", `/projects/${hiddenProjectId}`, { name: "Secret" }, 200);
  expect(await changes()).toEqual(before);
});

it("differs when notifications arrive or are read", async () => {
  const before = (await changes()).notifications;
  await send("patch", `/tasks/${taskId}`, { assigneeId: developerId }, 200);
  const arrived = (await changes()).notifications;
  expect(arrived).not.toBe(before);
  await request(app).post("/api/v1/notifications/read-all").set("Cookie", developer).expect(200);
  expect((await changes()).notifications).not.toBe(arrived);
});
