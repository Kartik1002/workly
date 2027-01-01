// Tests downloads of lists: the same filters and the same access as on the screens.

import request from "supertest";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

vi.mock("@workly/shared", async (importOriginal) => ({ ...(await importOriginal<object>()), EXPORT_MAX_ROWS: 3 }));

import { prisma } from "../../src/database/prisma.js";
import { toDateOnly, todayIn } from "../../src/utils/dates.js";
import { app, createTestCompany, signIn } from "./test-company.js";

let company: Awaited<ReturnType<typeof createTestCompany>>;
let other: Awaited<ReturnType<typeof createTestCompany>>;
const cookies: Record<"manager" | "developer" | "viewer" | "foreigner", string> = { manager: "", developer: "", viewer: "", foreigner: "" };
let project: Awaited<ReturnType<typeof company.addProject>>;
const today = toDateOnly(todayIn("UTC"));

beforeAll(async () => {
  company = await createTestCompany();
  other = await createTestCompany();
  const manager = await company.addUser("PROJECT_MANAGER");
  const developer = await company.addUser("DEVELOPER");
  const viewer = await company.addUser("VIEWER");
  for (const [name, { email }] of Object.entries({ manager, developer, viewer, foreigner: await other.addUser("ADMIN") })) {
    cookies[name as keyof typeof cookies] = await signIn(email);
  }
  project = await company.addProject("CSV", manager.id, [developer.id]);
  const task = await project.addTask({ assigneeId: developer.id });
  await prisma.task.update({ where: { id: task.id }, data: { title: '=cmd|"x", y', estimateMinutes: 90 } });
  await project.addTask({ status: "TESTING" });
  await project.addTask({ isDeleted: true });
  for (const [userId, minutes] of [[developer.id, 75], [manager.id, 30]] as const) {
    await prisma.timeEntry.create({ data: { taskId: task.id, projectId: project.id, userId, minutes, workedOn: new Date(today), note: "Zoë" } });
  }
}, 60_000);
afterAll(async () => {
  await company.remove();
  await other.remove();
  await prisma.$disconnect();
});

const download = (who: keyof typeof cookies, path: string) => request(app).get(`/api/v1${path}`).set("Cookie", cookies[who]);
const rowsOf = ({ text }: { text: string }) => text.trim().split("\r\n").slice(1);

it("sends tasks as a file, with hours and without formulas", async () => {
  const response = await download("manager", "/tasks/export?sortBy=title&sortDirection=asc").expect(200);
  expect(response.headers["content-type"]).toBe("text/csv; charset=utf-8");
  expect(response.headers["content-disposition"]).toBe(`attachment; filename=workly-tasks-${today}.csv`);
  expect(response.headers["cache-control"]).toBe("private, no-store");
  const rows = rowsOf(response);
  expect(rows).toHaveLength(2);
  expect(rows[0]).toMatch(/^CSV-1,"'=cmd\|""x"", y",CSV,Task,Backlog,Medium,developer,/);
  expect(rows[0]).toMatch(/,1\.5,1\.75$/);
  expect(rowsOf(await download("manager", "/tasks/export?status=TESTING").expect(200))).toHaveLength(1);
});

it("shows nobody more than the screen does", async () => {
  expect(rowsOf(await download("viewer", "/tasks/export").expect(200))).toHaveLength(0);
  expect(rowsOf(await download("foreigner", "/tasks/export").expect(200))).toHaveLength(0);
  expect(rowsOf(await download("viewer", "/projects/export").expect(200))).toHaveLength(0);
  expect(rowsOf(await download("manager", "/projects/export").expect(200))).toHaveLength(1);
  await download("viewer", "/users/export").expect(403);
  expect(rowsOf(await download("manager", "/users/export").expect(200))).toHaveLength(3);
  expect(rowsOf(await download("manager", "/reports/time/export").expect(200))).toHaveLength(2);
  const own = rowsOf(await download("developer", "/reports/time/export").expect(200));
  expect(own).toEqual([`${today},developer,CSV,CSV-1,"'=cmd|""x"", y",1.25,Zoë`]);
});

it("refuses wrong filters, and lists that would be cut", async () => {
  await download("manager", "/tasks/export?status=NOTHING").expect(400);
  await project.addTask();
  await project.addTask();
  const response = await download("manager", "/tasks/export").expect(400);
  expect((response.body as { error: { message: string } }).error.message).toBe("This list has 4 rows. Use the filters to get to 3 or fewer.");
});
