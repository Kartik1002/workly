// Tests time tracking: who may log and remove time, and whose time the report shows.

import { type RoleKey, taskDetailsSchema, timeByTaskPageSchema, timeEntryPageSchema, timeEntrySchema, timeReportSchema } from "@workly/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { z } from "zod";

import { prisma } from "../../src/database/prisma.js";
import { toDateOnly, todayIn } from "../../src/utils/dates.js";
import { app, createTestCompany, signIn } from "./test-company.js";

type Role = Exclude<RoleKey, "ADMIN">;
type Method = "get" | "post" | "patch" | "delete";
const ROLES: Role[] = ["PROJECT_MANAGER", "TEAM_LEAD", "DEVELOPER", "TESTER", "VIEWER"];

let company: Awaited<ReturnType<typeof createTestCompany>>;
let people: Record<Role, { id: string; cookie: string }>;
let projectId: string;
let hiddenProjectId: string;
let taskId: string;
let hiddenTaskId: string;
let trashedTaskId: string;
const today = toDateOnly(todayIn("UTC"));

beforeAll(async () => {
  company = await createTestCompany();
  const entries: [Role, { id: string; cookie: string }][] = [];
  for (const role of ROLES) {
    const { id, email } = await company.addUser(role);
    entries.push([role, { id, cookie: await signIn(email) }]);
  }
  people = Object.fromEntries(entries) as typeof people;
  const project = await company.addProject("TIME", people.PROJECT_MANAGER.id, ROLES.slice(1).map((role) => people[role].id));
  projectId = project.id;
  taskId = (await project.addTask({ assigneeId: people.DEVELOPER.id })).id;
  await prisma.task.update({ where: { id: taskId }, data: { estimateMinutes: 120 } });
  trashedTaskId = (await project.addTask({ assigneeId: people.DEVELOPER.id })).id;
  // The team lead is not in this project, and neither is the developer any more.
  const hidden = await company.addProject("HIDE", people.PROJECT_MANAGER.id, []);
  hiddenProjectId = hidden.id;
  hiddenTaskId = (await hidden.addTask()).id;
}, 60_000);
afterAll(async () => {
  await company.remove();
  await prisma.$disconnect();
});

function call(role: Role, method: Method, path: string, body?: object) {
  const pending = request(app)[method](`/api/v1${path}`).set("Cookie", people[role].cookie);
  return body ? pending.send(body) : pending;
}
async function read<Schema extends z.ZodType>(schema: Schema, pending: request.Test): Promise<z.output<Schema>> {
  const response = await pending;
  expect(response.status, response.text).toBeLessThan(300);
  return schema.parse((response.body as { data: unknown }).data);
}
const log = (role: Role, minutes: number, workedOn = today, task = taskId) => call(role, "post", `/tasks/${task}/time`, { minutes, workedOn });
const loggedOn = async (task: string) => (await read(taskDetailsSchema, call("PROJECT_MANAGER", "get", `/tasks/${task}`))).loggedMinutes;

describe("logging time", () => {
  it("is for people who work on the task or manage it", async () => {
    const entry = await read(timeEntrySchema, call("DEVELOPER", "post", `/tasks/${taskId}/time`, { minutes: 90, workedOn: today, note: " Design " }));
    expect(entry).toMatchObject({ minutes: 90, workedOn: today, note: "Design", canDelete: true, user: { id: people.DEVELOPER.id } });
    await log("TEAM_LEAD", 15).expect(201);
    await log("TESTER", 15).expect(403);
    await log("VIEWER", 15).expect(403);
    await log("DEVELOPER", 15, today, hiddenTaskId).expect(404);
    expect(await loggedOn(taskId)).toBe(105);
  });

  it("refuses impossible times, days to come, and time for someone else", async () => {
    for (const minutes of [0, -5, 1.5, 1441]) await log("DEVELOPER", minutes).expect(400);
    await log("DEVELOPER", 60, toDateOnly(todayIn("UTC", 1))).expect(400);
    await call("DEVELOPER", "post", `/tasks/${taskId}/time`, { minutes: 5, workedOn: today, userId: people.TESTER.id }).expect(400);
    const data = { taskId, projectId, userId: people.DEVELOPER.id, workedOn: new Date(today), minutes: 1441 };
    await expect(prisma.timeEntry.create({ data })).rejects.toThrow(/time_entries_minutes_check/);
  });

  it("can be removed by the person or a manager, which the activity shows", async () => {
    const before = await loggedOn(taskId);
    const own = await read(timeEntrySchema, log("DEVELOPER", 30));
    const other = await read(timeEntrySchema, log("DEVELOPER", 20));
    await call("TESTER", "delete", `/tasks/${taskId}/time/${own.id}`).expect(403);
    await call("DEVELOPER", "delete", `/tasks/${hiddenTaskId}/time/${own.id}`).expect(404);
    await call("PROJECT_MANAGER", "delete", `/tasks/${hiddenTaskId}/time/${own.id}`).expect(404);
    await call("DEVELOPER", "delete", `/tasks/${taskId}/time/${own.id}`).expect(200);
    await call("DEVELOPER", "delete", `/tasks/${taskId}/time/${own.id}`).expect(404);
    await call("PROJECT_MANAGER", "delete", `/tasks/${taskId}/time/${other.id}`).expect(200);
    expect(await loggedOn(taskId)).toBe(before);
    const events = await prisma.activity.findMany({ where: { taskId, action: "TIME_REMOVED" }, orderBy: { createdAt: "asc" }, select: { detail: true } });
    expect(events.map(({ detail }) => detail)).toEqual(["30 min", "20 min of developer"]);

    const page = await read(timeEntryPageSchema, call("TESTER", "get", `/tasks/${taskId}/time`));
    expect(page.total).toBe(2);
    expect(page.items.every((entry) => !entry.canDelete)).toBe(true);
  });
});

describe("the report", () => {
  beforeAll(async () => {
    await log("DEVELOPER", 60, "2026-03-10").expect(201);
    await log("DEVELOPER", 500, today, trashedTaskId).expect(201);
    await call("PROJECT_MANAGER", "delete", `/tasks/${trashedTaskId}`).expect(200);
    await log("PROJECT_MANAGER", 40, today, hiddenTaskId).expect(201);
  }, 60_000);
  const report = (role: Role, query = "") => read(timeReportSchema, call(role, "get", `/reports/time${query}`));

  it("covers the projects a manager can reach, without the trash", async () => {
    const all = await report("PROJECT_MANAGER");
    expect(all).toMatchObject({ isPersonal: false, totalMinutes: 205 });
    expect(all.people.items.map(({ user, minutes }) => [user.id, minutes])).toEqual([
      [people.DEVELOPER.id, 150],
      [people.PROJECT_MANAGER.id, 40],
      [people.TEAM_LEAD.id, 15],
    ]);
    expect(all.projects.items.map(({ project, minutes }) => [project.id, minutes])).toEqual([[projectId, 165], [hiddenProjectId, 40]]);
    expect((await report("TEAM_LEAD")).totalMinutes).toBe(165);
    expect((await report("TEAM_LEAD", `?projectId=${hiddenProjectId}`)).totalMinutes).toBe(0);
  });

  it("shows everyone else only their own time", async () => {
    expect(await report("DEVELOPER")).toMatchObject({ isPersonal: true, totalMinutes: 150, people: { total: 1 } });
    expect((await report("DEVELOPER", `?userId=${people.TEAM_LEAD.id}`)).totalMinutes).toBe(0);
    expect((await report("VIEWER")).totalMinutes).toBe(0);
    const tasks = await read(timeByTaskPageSchema, call("VIEWER", "get", "/reports/time/tasks"));
    expect(tasks.total).toBe(0);
  });

  it("filters by day and compares the whole time with the estimate", async () => {
    expect((await report("PROJECT_MANAGER", "?from=2026-03-10&to=2026-03-10")).totalMinutes).toBe(60);
    expect((await report("PROJECT_MANAGER", `?userId=${people.TEAM_LEAD.id}`)).totalMinutes).toBe(15);
    await call("PROJECT_MANAGER", "get", "/reports/time?from=2026-03-10&to=2026-03-09").expect(400);
    const page = await read(timeByTaskPageSchema, call("PROJECT_MANAGER", "get", "/reports/time/tasks?from=2026-03-10&to=2026-03-10"));
    expect(page).toMatchObject({ total: 1, items: [{ task: { id: taskId }, minutes: 60, totalMinutes: 165, estimateMinutes: 120 }] });
    const second = await read(timeByTaskPageSchema, call("PROJECT_MANAGER", "get", "/reports/time/tasks?page=2&pageSize=1"));
    expect(second).toMatchObject({ total: 2, items: [{ task: { id: hiddenTaskId }, minutes: 40 }] });
  });
});
