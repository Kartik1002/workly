// Tests "blocked by": who may link tasks, which links are refused, and what a blocker prevents.

import { notificationPageSchema, type RoleKey, taskDetailsSchema, taskPageSchema } from "@workly/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { prisma } from "../../src/database/prisma.js";
import { app, createTestCompany, signIn } from "./test-company.js";

type Role = Extract<RoleKey, "PROJECT_MANAGER" | "DEVELOPER">;
type Method = "get" | "post" | "patch" | "delete";

let company: Awaited<ReturnType<typeof createTestCompany>>;
let cookies: Record<Role, string>;
let developerId: string;
let project: Awaited<ReturnType<typeof company.addProject>>;
let otherProject: Awaited<ReturnType<typeof company.addProject>>;

beforeAll(async () => {
  company = await createTestCompany();
  const manager = await company.addUser("PROJECT_MANAGER");
  const developer = await company.addUser("DEVELOPER");
  developerId = developer.id;
  cookies = { PROJECT_MANAGER: await signIn(manager.email), DEVELOPER: await signIn(developer.email) };
  project = await company.addProject("DEP", manager.id, [developerId]);
  otherProject = await company.addProject("ELSE", manager.id, []);
}, 60_000);
afterAll(async () => {
  await company.remove();
  await prisma.$disconnect();
});

function call(role: Role, method: Method, path: string, body?: object) {
  const pending = request(app)[method](`/api/v1${path}`).set("Cookie", cookies[role]);
  return body ? pending.send(body) : pending;
}
const block = (taskId: string, blockerId: string, role: Role = "PROJECT_MANAGER") => call(role, "post", `/tasks/${taskId}/blockers`, { blockerId });
const move = (taskId: string, status: string, role: Role = "PROJECT_MANAGER") => call(role, "patch", `/tasks/${taskId}`, { status });
async function details(taskId: string, role: Role = "PROJECT_MANAGER") {
  return taskDetailsSchema.parse(((await call(role, "get", `/tasks/${taskId}`).expect(200)).body as { data: unknown }).data);
}
const addTasks = async (count: number) => {
  const ids: string[] = [];
  for (let index = 0; index < count; index += 1) ids.push((await project.addTask({ assigneeId: developerId })).id);
  return ids as [string, string, string, string];
};
const messageOf = (response: { body: unknown }) => (response.body as { error: { message: string } }).error.message;
const unblocked = async () => {
  const response = await call("DEVELOPER", "get", "/notifications?pageSize=100").expect(200);
  return notificationPageSchema.parse((response.body as { data: unknown }).data).items.filter(({ type }) => type === "UNBLOCKED").map(({ task }) => task?.id);
};

describe("linking tasks", () => {
  it("shows both sides and keeps a history", async () => {
    const [task, blocker] = await addTasks(2);
    await block(task, blocker).expect(201);
    expect(await details(task)).toMatchObject({ blockedBy: [{ id: blocker, status: "BACKLOG" }], blocking: [], openBlockerCount: 1 });
    expect(await details(blocker)).toMatchObject({ blockedBy: [], blocking: [{ id: task }], openBlockerCount: 0 });
    await call("PROJECT_MANAGER", "delete", `/tasks/${task}/blockers/${blocker}`).expect(200);
    await call("PROJECT_MANAGER", "delete", `/tasks/${task}/blockers/${blocker}`).expect(404);
    expect(await details(task)).toMatchObject({ blockedBy: [], openBlockerCount: 0 });
    const events = await prisma.activity.findMany({ where: { taskId: task }, orderBy: { createdAt: "asc" }, select: { action: true } });
    expect(events.map(({ action }) => action)).toEqual(["BLOCKER_ADDED", "BLOCKER_REMOVED"]);
  });

  it("is only for people who may edit the task", async () => {
    const [task, blocker] = await addTasks(2);
    await block(task, blocker, "DEVELOPER").expect(403);
    await block(task, blocker).expect(201);
    await call("DEVELOPER", "delete", `/tasks/${task}/blockers/${blocker}`).expect(403);
  });

  it("refuses the task itself, doubles, other projects, finished and deleted tasks", async () => {
    const [task, blocker, done, deleted] = await addTasks(4);
    await block(task, task).expect(400);
    await block(task, (await otherProject.addTask()).id).expect(400);
    await move(done, "COMPLETED").expect(200);
    await block(task, done).expect(409);
    await block(done, task).expect(409);
    await call("PROJECT_MANAGER", "delete", `/tasks/${deleted}`).expect(200);
    await block(task, deleted).expect(400);
    await block(task, blocker).expect(201);
    await block(task, blocker).expect(409);
  });

  it("refuses loops, also through others, in the trash, and at the same moment", async () => {
    const [a, b, c] = await addTasks(3);
    await block(a, b).expect(201);
    await block(b, c).expect(201);
    expect(messageOf(await block(c, a).expect(409))).toContain("is itself waiting for this task");
    await call("PROJECT_MANAGER", "delete", `/tasks/${b}`).expect(200);
    await block(c, a).expect(409);

    const [d, e] = await addTasks(2);
    const answers = await Promise.all([block(d, e), block(e, d)]);
    expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);
  });

  it("is protected by the database as well", async () => {
    const [task] = await addTasks(1);
    const link = { projectId: project.id, createdById: developerId, taskId: task };
    await expect(prisma.taskDependency.create({ data: { ...link, blockerId: task } })).rejects.toThrow(/task_dependencies_self_check/);
    await expect(prisma.taskDependency.create({ data: { ...link, blockerId: (await otherProject.addTask()).id } })).rejects.toThrow();
  });
});

describe("a blocked task", () => {
  it("can move on, but is not completed before its blockers are", async () => {
    const [task, first, second] = await addTasks(3);
    await block(task, first).expect(201);
    await block(task, second).expect(201);
    expect((await details(task, "DEVELOPER")).access.statuses).not.toContain("COMPLETED");
    await move(task, "IN_PROGRESS", "DEVELOPER").expect(200);
    const refused = await move(task, "COMPLETED", "DEVELOPER").expect(409);
    expect(messageOf(refused)).toMatch(/^Finish DEP-\d+, DEP-\d+ first\.$/);

    await move(first, "COMPLETED").expect(200);
    await move(task, "COMPLETED").expect(409);
    expect(await unblocked()).not.toContain(task);
    await move(second, "CANCELLED").expect(200);
    expect((await unblocked()).filter((id) => id === task)).toHaveLength(1);
    await move(second, "COMPLETED").expect(200);
    expect((await unblocked()).filter((id) => id === task)).toHaveLength(1);

    const response = await call("DEVELOPER", "get", `/tasks?projectId=${project.id}&pageSize=100`).expect(200);
    const listed = taskPageSchema.parse((response.body as { data: unknown }).data).items.find(({ id }) => id === task);
    expect(listed?.openBlockerCount).toBe(0);
    expect(listed?.access.statuses).toContain("COMPLETED");
    await move(task, "COMPLETED", "DEVELOPER").expect(200);
  });

  it("is free while its blocker is in the trash, and blocked again after a restore", async () => {
    const [task, blocker] = await addTasks(2);
    await block(task, blocker).expect(201);
    await call("PROJECT_MANAGER", "delete", `/tasks/${blocker}`).expect(200);
    expect(await details(task)).toMatchObject({ blockedBy: [], openBlockerCount: 0 });
    await call("PROJECT_MANAGER", "post", `/tasks/${blocker}/restore`).expect(200);
    expect(await details(task)).toMatchObject({ openBlockerCount: 1 });
  });
});
