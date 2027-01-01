// Tests the company's name and time zone, and that the time zone decides which day it is.

import request from "supertest";
import { afterAll, beforeAll, expect, it } from "vitest";

import { prisma } from "../../src/database/prisma.js";
import { sendDeadlineReminders } from "../../src/services/reminders.service.js";
import { toDateOnly, todayIn } from "../../src/utils/dates.js";
import { app, createTestCompany, signIn } from "./test-company.js";

// 26 hours apart, so it is never the same day in both.
const LATEST = "Etc/GMT+12";
const EARLIEST = "Pacific/Kiritimati";

let company: Awaited<ReturnType<typeof createTestCompany>>;
let admin: string;
let developer: string;
let developerId: string;
let projectId: string;

beforeAll(async () => {
  company = await createTestCompany();
  const { id, email } = await company.addUser("ADMIN");
  const worker = await company.addUser("DEVELOPER");
  developerId = worker.id;
  const project = await company.addProject("DAY", id, [developerId]);
  projectId = project.id;
  await prisma.project.update({ where: { id: projectId }, data: { status: "ACTIVE" } });
  const task = await project.addTask({ assigneeId: developerId });
  await prisma.task.update({ where: { id: task.id }, data: { dueDate: todayIn(LATEST) } });
  [admin, developer] = [await signIn(email), await signIn(worker.email)];
}, 60_000);
afterAll(async () => {
  await company.remove();
  await prisma.$disconnect();
});

const save = (body: object, cookie = admin) => request(app).put("/api/v1/settings/company").set("Cookie", cookie).send(body);
async function read(path: string, cookie = developer): Promise<unknown> {
  return ((await request(app).get(`/api/v1${path}`).set("Cookie", cookie).expect(200)).body as { data: unknown }).data;
}

it("is changed by administrators only, and seen by everyone", async () => {
  await save({ name: "Mine", timeZone: "UTC" }, developer).expect(403);
  for (const wrong of [{ name: "x", timeZone: "UTC" }, { name: "Fine", timeZone: "+05:30" }, { name: "Fine" }, { name: "Fine", timeZone: "UTC", id: "1" }]) {
    await save(wrong).expect(400);
  }
  await save({ name: " Renamed ", timeZone: "Asia/Kolkata" }).expect(200);
  expect(await read("/auth/me")).toMatchObject({ organization: { name: "Renamed", timeZone: "Asia/Kolkata" } });
});

it("decides what is due today and what is overdue", async () => {
  await save({ name: "Days", timeZone: LATEST }).expect(200);
  expect(await read("/dashboard/me")).toMatchObject({ dueToday: { total: 1 }, overdue: { total: 0 } });
  expect(await read(`/users/${developerId}/work`, admin)).toMatchObject({ workload: { overdueTasks: 0, dueSoonTasks: 1 } });
  await save({ name: "Days", timeZone: EARLIEST }).expect(200);
  expect(await read("/dashboard/me")).toMatchObject({ dueToday: { total: 0 }, overdue: { total: 1 } });
  expect(await read("/dashboard/reports", admin)).toMatchObject({ summary: { overdueTasks: 1 }, team: { items: [{ overdueTasks: 1 }, { overdueTasks: 0 }] } });
  expect(await read(`/users/${developerId}/work`, admin)).toMatchObject({ workload: { overdueTasks: 1, dueSoonTasks: 0 } });
});

it("counts a report's days from midnight to midnight there", async () => {
  await save({ name: "Days", timeZone: EARLIEST }).expect(200);
  const today = toDateOnly(todayIn(EARLIEST));
  const total = async (from: string, to: string) => ((await read(`/dashboard/reports?from=${from}&to=${to}`, admin)) as { summary: { totalTasks: number } }).summary.totalTasks;
  expect(await total(today, today)).toBe(1);
  const yesterday = toDateOnly(todayIn(EARLIEST, -1));
  expect(await total(yesterday, yesterday)).toBe(0);
});

it("decides which reminder is sent", async () => {
  const latest = async () => (await prisma.notification.findFirst({ where: { recipientId: developerId }, orderBy: { createdAt: "desc" }, select: { type: true } }))?.type;
  await save({ name: "Days", timeZone: LATEST }).expect(200);
  await sendDeadlineReminders(company.organizationId);
  expect(await latest()).toBe("DUE_SOON");
  await save({ name: "Days", timeZone: EARLIEST }).expect(200);
  await sendDeadlineReminders(company.organizationId);
  expect(await latest()).toBe("OVERDUE");
});
