// Tests the numbers of both dashboards and who may see them.

import {
  type PersonalDashboard,
  personalDashboardSchema,
  type ReportDashboard,
  reportDashboardSchema,
  ROLE_KEYS,
  type RoleKey,
  type TaskPriorityKey,
  type TaskStatusKey,
} from "@workly/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { z } from "zod";

import { prisma } from "../../src/database/prisma.js";
import { todayIn } from "../../src/utils/dates.js";
import { app, createTestCompany, signIn } from "./test-company.js";

type Company = Awaited<ReturnType<typeof createTestCompany>>;
type Person = { id: string; email: string; cookie: string };

let company: Company;
let other: Company;
let empty: Company;
let people: Record<RoleKey, Person>;
/** In the second project only. */
let second: Person;
let foreigner: Person;
let newcomer: Person;
/** The team of the first project is everyone but the administrator and `second`. */
let alpha: string;
let beta: string;
let archived: string;
let foreign: string;

interface SeedTask {
  title: string;
  status?: TaskStatusKey;
  priority?: TaskPriorityKey;
  due?: number;
  assignee?: Person;
  reviewer?: Person;
  helpers?: Person[];
  created?: string;
  isDeleted?: boolean;
}
const numbers = new Map<string, number>();

async function addTask(projectId: string, by: string, task: SeedTask): Promise<string> {
  const number = (numbers.get(projectId) ?? 0) + 1;
  numbers.set(projectId, number);
  const { id } = await prisma.task.create({
    data: {
      projectId,
      number,
      title: task.title,
      status: task.status ?? "BACKLOG",
      priority: task.priority ?? "MEDIUM",
      dueDate: task.due === undefined ? null : todayIn("UTC", task.due),
      assigneeId: task.assignee?.id ?? null,
      reviewerId: task.reviewer?.id ?? null,
      completedAt: task.status === "COMPLETED" ? new Date() : null,
      createdAt: new Date(task.created ?? "2026-06-15T12:00:00Z"),
      createdById: by,
      updatedById: by,
      ...(task.isDeleted ? { deletedAt: new Date(), deletedById: by } : {}),
    },
  });
  await prisma.taskCollaborator.createMany({ data: (task.helpers ?? []).map((person) => ({ taskId: id, projectId, userId: person.id })) });
  await prisma.activity.create({ data: { projectId, taskId: id, actorId: by, action: "CREATED" } });
  return id;
}

beforeAll(async () => {
  [company, other, empty] = [await createTestCompany(), await createTestCompany(), await createTestCompany()];
  const addPerson = async (home: Company, role: RoleKey, name?: string): Promise<Person> => {
    const user = await home.addUser(role, name);
    return { ...user, cookie: await signIn(user.email) };
  };
  const entries: [RoleKey, Person][] = [];
  for (const role of ROLE_KEYS) entries.push([role, await addPerson(company, role)]);
  people = Object.fromEntries(entries) as Record<RoleKey, Person>;
  second = await addPerson(company, "DEVELOPER", "second");
  foreigner = await addPerson(other, "ADMIN", "foreigner");
  newcomer = await addPerson(empty, "ADMIN", "newcomer");
  const former = await company.addUser("DEVELOPER", "former");
  const { ADMIN, PROJECT_MANAGER, TEAM_LEAD, DEVELOPER, TESTER, VIEWER } = people;

  alpha = (await company.addProject("ALPHA", PROJECT_MANAGER.id, [TEAM_LEAD.id, DEVELOPER.id, TESTER.id, VIEWER.id, former.id])).id;
  beta = (await company.addProject("BETA", ADMIN.id, [second.id])).id;
  archived = (await company.addProject("OLD", ADMIN.id, [DEVELOPER.id])).id;
  foreign = (await other.addProject("ALPHA", foreigner.id, [])).id;
  await prisma.user.update({ where: { id: former.id }, data: { deactivatedAt: new Date() } });
  await prisma.project.update({ where: { id: alpha }, data: { status: "AT_RISK", endDate: todayIn("UTC", 5) } });
  await prisma.project.update({ where: { id: beta }, data: { status: "ON_HOLD", endDate: todayIn("UTC", 60) } });
  await prisma.project.update({ where: { id: archived }, data: { status: "ACTIVE", archivedAt: new Date(), archivedById: ADMIN.id } });

  const by = PROJECT_MANAGER.id;
  await addTask(alpha, by, { title: "Late", status: "IN_PROGRESS", priority: "HIGH", due: -2, assignee: DEVELOPER, helpers: [TESTER] });
  await addTask(alpha, by, { title: "Today", status: "IN_REVIEW", priority: "CRITICAL", due: 0, assignee: DEVELOPER, reviewer: TEAM_LEAD });
  await addTask(alpha, by, { title: "Soon", status: "ASSIGNED", priority: "LOW", due: 3, assignee: TESTER });
  await addTask(alpha, by, { title: "Far", priority: "LOW", due: 40 });
  await addTask(alpha, by, { title: "Done late", status: "COMPLETED", priority: "HIGH", due: -9, assignee: DEVELOPER, created: "2026-01-31T23:30:00Z" });
  await addTask(alpha, by, { title: "Dropped", status: "CANCELLED", priority: "HIGH", due: -9, assignee: DEVELOPER, created: "2026-01-10T00:00:00Z" });
  await addTask(alpha, by, { title: "Deleted", status: "IN_PROGRESS", due: -1, assignee: DEVELOPER, isDeleted: true });
  await addTask(beta, ADMIN.id, { title: "Beta task", status: "IN_PROGRESS", due: -1, assignee: second });
  await addTask(archived, ADMIN.id, { title: "Old task", status: "IN_PROGRESS", due: -1, assignee: DEVELOPER });
  await addTask(foreign, foreigner.id, { title: "Foreign task", status: "IN_PROGRESS", due: -1, assignee: foreigner });
}, 120_000);
afterAll(async () => {
  await company.remove();
  await other.remove();
  await empty.remove();
  await prisma.$disconnect();
}, 90_000);

const get = (person: Person, path: string) => request(app).get(`/api/v1/dashboard/${path}`).set("Cookie", person.cookie);
async function read<Schema extends z.ZodType>(schema: Schema, pending: request.Test): Promise<z.output<Schema>> {
  const response = await pending;
  expect(response.status, response.text).toBe(200);
  return schema.parse((response.body as { data: unknown }).data);
}
const reports = (person: Person, query = ""): Promise<ReportDashboard> => read(reportDashboardSchema, get(person, `reports${query}`));
const personal = (person: Person, query = ""): Promise<PersonalDashboard> => read(personalDashboardSchema, get(person, `me${query}`));
const titles = (group: { items: { title: string }[] }) => group.items.map((task) => task.title);
/** Leaves out what is 0, so that a test names only what matters. */
const filled = <Item extends { count: number }>(items: Item[]) => items.filter((item) => item.count > 0);

describe("who may see reports", () => {
  it("refuses people without the permission, whatever they ask for", async () => {
    for (const role of ["DEVELOPER", "TESTER", "VIEWER"] as const) {
      for (const query of ["", `?projectId=${alpha}`]) {
        const response = await get(people[role], `reports${query}`);
        expect(response.status).toBe(403);
        expect(response.body).not.toHaveProperty("data");
      }
    }
    for (const path of ["reports", "me"]) expect((await request(app).get(`/api/v1/dashboard/${path}`)).status).toBe(401);
  });

  it("shows an administrator the whole company and no other company", async () => {
    const data = await reports(people.ADMIN);
    expect(data.isCompanyWide).toBe(true);
    // Seven active people; the deactivated one is not counted. At risk counts as active, on hold and archived do not.
    expect(data.summary).toEqual({ totalEmployees: 7, activeProjects: 1, totalTasks: 7, completedTasks: 1, inProgressTasks: 2, overdueTasks: 2 });
    expect(JSON.stringify(data)).not.toMatch(/Foreign|Old task|Deleted|foreigner/);

    const abroad = await reports(foreigner);
    expect(abroad.summary).toEqual({ totalEmployees: 1, activeProjects: 0, totalTasks: 1, completedTasks: 0, inProgressTasks: 1, overdueTasks: 1 });
  });

  it("limits managers and leads to their own projects", async () => {
    for (const role of ["PROJECT_MANAGER", "TEAM_LEAD"] as const) {
      const data = await reports(people[role]);
      expect(data.isCompanyWide).toBe(false);
      expect(data.summary).toEqual({ totalEmployees: 5, activeProjects: 1, totalTasks: 6, completedTasks: 1, inProgressTasks: 1, overdueTasks: 1 });
      expect(data.projects.items.map((project) => project.key)).toEqual(["ALPHA"]);
      expect(JSON.stringify(data)).not.toMatch(/BETA|Beta task|second/);
    }
  });

  it("answers 404 for a project that is out of reach", async () => {
    expect((await get(people.PROJECT_MANAGER, `reports?projectId=${beta}`)).status).toBe(404);
    expect((await get(people.ADMIN, `reports?projectId=${foreign}`)).status).toBe(404);
    expect((await get(people.DEVELOPER, `me?projectId=${beta}`)).status).toBe(404);
  });

  it("gives a role that was explicitly allowed only its own projects, without employee details", async () => {
    const permission = await prisma.permission.findUniqueOrThrow({ where: { key: "report:view" }, select: { id: true } });
    const grant = { roleId: company.roleIds.VIEWER, permissionId: permission.id };
    await prisma.rolePermission.create({ data: grant });
    const data = await reports(people.VIEWER);
    await prisma.rolePermission.delete({ where: { roleId_permissionId: grant } });
    expect(data).toMatchObject({ isCompanyWide: false, team: null, summary: { totalTasks: 6 } });
  });
});

describe("report numbers", () => {
  it("counts tasks by status, and open tasks by priority", async () => {
    const data = await reports(people.PROJECT_MANAGER);
    expect(data.tasksByStatus).toHaveLength(8);
    expect(filled(data.tasksByStatus)).toEqual([
      { status: "BACKLOG", count: 1 },
      { status: "ASSIGNED", count: 1 },
      { status: "IN_PROGRESS", count: 1 },
      { status: "IN_REVIEW", count: 1 },
      { status: "COMPLETED", count: 1 },
      { status: "CANCELLED", count: 1 },
    ]);
    // The finished and the cancelled task are both high, and are left out.
    expect(filled(data.tasksByPriority)).toEqual([
      { priority: "CRITICAL", count: 1 },
      { priority: "HIGH", count: 1 },
      { priority: "LOW", count: 2 },
    ]);
  });

  it("describes projects with their manager, dates and progress", async () => {
    const { projects } = await reports(people.ADMIN);
    expect(projects.total).toBe(2);
    expect(projects.items.map((project) => project.key)).toEqual(["ALPHA", "BETA"]);
    expect(projects.items[0]).toMatchObject({
      id: alpha,
      status: "AT_RISK",
      startDate: "2026-01-01",
      manager: { name: "project_manager" },
      progress: { completedTasks: 1, eligibleTasks: 5, percent: 20 },
    });
  });

  it("counts each person's work as assignee and collaborator, busiest first, without cancelled tasks", async () => {
    const { team } = await reports(people.PROJECT_MANAGER);
    expect(team?.total).toBe(5);
    expect(team?.items.map(({ user, role, assignedTasks, completedTasks, openTasks, overdueTasks }) => [user.name, role, assignedTasks, completedTasks, openTasks, overdueTasks])).toEqual([
      ["developer", "Developer", 3, 1, 2, 1],
      ["tester", "Tester", 2, 0, 2, 1],
      ["project_manager", "Project Manager", 0, 0, 0, 0],
      ["team_lead", "Team Lead", 0, 0, 0, 0],
      ["viewer", "Viewer", 0, 0, 0, 0],
    ]);
  });

  it("lists upcoming project and task deadlines in order, and the newest tasks", async () => {
    const data = await reports(people.PROJECT_MANAGER);
    expect(data.upcomingDeadlines.map(({ type, name, owner }) => [type, name, owner?.name])).toEqual([
      ["TASK", "Today", "developer"],
      ["TASK", "Soon", "tester"],
      ["PROJECT", "ALPHA", "project_manager"],
    ]);
    expect(data.recentTasks).toHaveLength(6);
    expect(titles({ items: data.recentTasks }).slice(-2)).toEqual(["Done late", "Dropped"]);
    expect(data.recentTasks.find((task) => task.title === "Late")?.collaborators.map((person) => person.name)).toEqual(["tester"]);
  });

  it("filters by project, and by the day tasks were created, including the last day", async () => {
    const inBeta = await reports(people.ADMIN, `?projectId=${beta}`);
    expect(inBeta).toMatchObject({ isCompanyWide: false, summary: { totalEmployees: 2, activeProjects: 0, totalTasks: 1, overdueTasks: 1 } });
    expect(titles({ items: inBeta.recentTasks })).toEqual(["Beta task"]);

    const january = await reports(people.PROJECT_MANAGER, "?from=2026-01-11&to=2026-01-31");
    expect(january.summary).toMatchObject({ totalTasks: 1, completedTasks: 1, overdueTasks: 0, totalEmployees: 5, activeProjects: 1 });
    expect(titles({ items: january.recentTasks })).toEqual(["Done late"]);
    // Progress is a fact about the project, not about a period.
    expect(january.projects.items[0]?.progress.percent).toBe(20);
    expect((await reports(people.PROJECT_MANAGER, "?to=2026-01-30")).summary.totalTasks).toBe(1);
  });

  it("refuses a range that ends before it starts, and other invalid filters", async () => {
    for (const query of ["from=2026-02-01&to=2026-01-01", "from=yesterday", "projectId=1"]) {
      expect((await get(people.ADMIN, `reports?${query}`)).status).toBe(400);
    }
  });

  it("answers with zeros and empty lists for a new company", async () => {
    const data = await reports(newcomer);
    expect(data.summary).toEqual({ totalEmployees: 1, activeProjects: 0, totalTasks: 0, completedTasks: 0, inProgressTasks: 0, overdueTasks: 0 });
    expect(data).toMatchObject({ projects: { total: 0, items: [] }, recentTasks: [], upcomingDeadlines: [] });
    expect(data.team?.items).toHaveLength(1);
  });
});

describe("personal dashboard", () => {
  it("groups only the person's own tasks", async () => {
    const data = await personal(people.DEVELOPER);
    // Without the archived project and the task in the trash.
    expect(data.summary).toEqual({ totalTasks: 4, completedTasks: 1, inProgressTasks: 1 });
    expect(titles(data.overdue)).toEqual(["Late"]);
    expect(titles(data.dueToday)).toEqual(["Today"]);
    expect(titles(data.upcoming)).toEqual([]);
    expect(titles(data.highPriority)).toEqual(["Late", "Today"]);
    expect([...new Set(data.recentActivity.map((event) => event.task?.title))].sort()).toEqual(["Done late", "Dropped", "Late", "Today"]);
  });

  it("includes tasks the person helps with or reviews", async () => {
    const tester = await personal(people.TESTER);
    expect([titles(tester.overdue), titles(tester.upcoming), tester.summary.totalTasks]).toEqual([["Late"], ["Soon"], 2]);
    expect(titles((await personal(people.TEAM_LEAD)).dueToday)).toEqual(["Today"]);
  });

  it("ignores a request for someone else, and works for someone without tasks", async () => {
    const data = await personal(people.VIEWER, `?userId=${people.DEVELOPER.id}`);
    expect(data).toEqual({
      summary: { totalTasks: 0, completedTasks: 0, inProgressTasks: 0 },
      overdue: { total: 0, items: [] },
      dueToday: { total: 0, items: [] },
      upcoming: { total: 0, items: [] },
      highPriority: { total: 0, items: [] },
      recentActivity: [],
    });
  });

  it("limits the lists but not the counts", async () => {
    for (let index = 0; index < 8; index += 1) await addTask(beta, people.ADMIN.id, { title: `Extra ${index}`, status: "ASSIGNED", due: 2, assignee: second });
    const { upcoming } = await personal(second);
    expect([upcoming.total, upcoming.items.length]).toEqual([8, 6]);
  });

  it("filters by project", async () => {
    expect((await personal(people.ADMIN, `?projectId=${alpha}`)).summary.totalTasks).toBe(0);
    expect((await personal(people.DEVELOPER, `?projectId=${alpha}`)).summary.totalTasks).toBe(4);
  });
});
