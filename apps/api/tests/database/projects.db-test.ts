import {
  deadlineChangePageSchema,
  featureSchema,
  milestoneSchema,
  projectActivityPageSchema,
  projectDeadlineSchema,
  projectDetailsSchema,
  projectMemberSchema,
  projectPageSchema,
  projectTaskPageSchema,
  ROLE_KEYS,
  type RoleKey,
  userWorkSchema,
} from "@workly/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { prisma } from "../../src/database/prisma.js";
import type { TaskStatus } from "../../src/generated/prisma/enums.js";
import { app, createTestCompany, signIn } from "./test-company.js";

type Company = Awaited<ReturnType<typeof createTestCompany>>;
type Method = "get" | "post" | "patch" | "delete";
type Person = { id: string; email: string; cookie: string };

let company: Company;
let other: Company;
let people: Record<RoleKey, Person>;
let foreignProjectId: string;
let foreignerId: string;

const missing = "0199d9d2-7c11-7a4e-9a53-0d8a1f0e4c11";
const members = z.array(projectMemberSchema);

beforeAll(async () => {
  company = await createTestCompany();
  other = await createTestCompany();
  const entries: [RoleKey, Person][] = [];
  for (const role of ROLE_KEYS) {
    const user = await company.addUser(role);
    entries.push([role, { ...user, cookie: await signIn(user.email) }]);
  }
  people = Object.fromEntries(entries) as Record<RoleKey, Person>;
  foreignerId = (await other.addUser("ADMIN")).id;
  foreignProjectId = (await other.addProject("FOREIGN", foreignerId, [])).id;
}, 120_000);

afterAll(async () => {
  await company.remove();
  await other.remove();
  await prisma.$disconnect();
});

function call(role: RoleKey, method: Method, path: string, body?: object) {
  const pending = request(app)[method](`/api/v1${path}`).set("Cookie", people[role].cookie);
  return body ? pending.send(body) : pending;
}

/** Checks that the answer has the promised shape, and returns it. */
async function read<Schema extends z.ZodType>(schema: Schema, pending: request.Test): Promise<z.output<Schema>> {
  const response = await pending;
  expect(response.status, response.text).toBeLessThan(300);
  return schema.parse((response.body as { data: unknown }).data);
}

const failedField = (response: request.Response) =>
  (response.body as { error: { details?: { path: string }[] } }).error.details?.[0]?.path;

let nextKey = 1;
const newProject = (extra: object = {}) => ({
  key: `P${nextKey++}`,
  name: "Test project",
  client: "Client",
  managerId: people.PROJECT_MANAGER.id,
  startDate: "2026-01-10",
  endDate: "2026-06-30",
  ...extra,
});

/** Managed by the project manager. Everyone except the administrator is a member. */
async function createProject(extra: object = {}) {
  const team = ROLE_KEYS.filter((role) => role !== "ADMIN" && role !== "PROJECT_MANAGER").map((role) => ({ userId: people[role].id }));
  return read(projectDetailsSchema, call("PROJECT_MANAGER", "post", "/projects", newProject({ members: team, ...extra })));
}

const nextNumber = new Map<string, number>();
/** There is no endpoint for tasks yet, so tests write them directly. */
async function addTask(projectId: string, status: TaskStatus, data: { assigneeId?: string; dueDate?: string; title?: string; featureId?: string; milestoneId?: string } = {}) {
  const number = (nextNumber.get(projectId) ?? 0) + 1;
  nextNumber.set(projectId, number);
  const { dueDate, title = `Task ${number}`, ...links } = data;
  const task = await prisma.task.create({
    data: {
      projectId,
      number,
      title,
      status,
      completedAt: status === "COMPLETED" ? new Date() : null,
      dueDate: dueDate ? new Date(dueDate) : null,
      createdById: people.ADMIN.id,
      updatedById: people.ADMIN.id,
      ...links,
    },
  });
  return task.id;
}
const setStatus = (id: string, status: TaskStatus) =>
  prisma.task.update({ where: { id }, data: { status, completedAt: status === "COMPLETED" ? new Date() : null } });

const actions = async (projectId: string) =>
  (await read(projectActivityPageSchema, call("PROJECT_MANAGER", "get", `/projects/${projectId}/activity`))).items.map(
    ({ action, detail }) => [action, detail],
  );

describe("permissions", () => {
  let projectId: string;
  beforeAll(async () => {
    projectId = (await createProject()).id;
  });

  it.each(ROLE_KEYS)("%s reads the project, and changes it only with permission", async (role) => {
    for (const path of ["", "/members", "/milestones", "/features", "/tasks", "/deadlines", "/deadline-changes", "/activity"]) {
      expect((await call(role, "get", `/projects/${projectId}${path}`)).status, path).toBe(200);
    }
    // Invalid bodies and unknown IDs: 400 and 404 mean that the permission check let the request pass.
    const changes: [Method, string, number][] = [
      ["post", "/projects", 400],
      ["patch", `/projects/${projectId}`, 400],
      ["post", `/projects/${projectId}/members`, 400],
      ["patch", `/projects/${projectId}/members/${missing}`, 400],
      ["delete", `/projects/${projectId}/members/${missing}`, 404],
      ["post", `/projects/${projectId}/milestones`, 400],
      ["patch", `/projects/${projectId}/milestones/${missing}`, 400],
      ["delete", `/projects/${projectId}/milestones/${missing}`, 404],
      ["post", `/projects/${projectId}/features`, 400],
      ["patch", `/projects/${projectId}/features/${missing}`, 400],
      ["delete", `/projects/${projectId}/features/${missing}`, 404],
    ];
    const canChange = role === "ADMIN" || role === "PROJECT_MANAGER";
    for (const [method, path, passed] of changes) {
      const { status } = await call(role, method, path, method === "delete" ? undefined : {});
      expect(status, `${method} ${path}`).toBe(canChange ? passed : 403);
    }
  });

  it("hides projects from people who are not in them, and from other companies", async () => {
    const own = await read(projectDetailsSchema, call("ADMIN", "post", "/projects", newProject({ managerId: people.ADMIN.id, name: "Hidden" })));
    for (const [role, id] of [["PROJECT_MANAGER", own.id], ["ADMIN", foreignProjectId]] as const) {
      for (const path of ["", "/members", "/milestones", "/features", "/tasks", "/deadlines", "/deadline-changes", "/activity"]) {
        expect((await call(role, "get", `/projects/${id}${path}`)).status, path).toBe(404);
      }
      await call(role, "patch", `/projects/${id}`, { name: "Taken over" }).expect(404);
      await call(role, "post", `/projects/${id}/members`, { userId: people[role].id }).expect(404);
      await call(role, "post", `/projects/${id}/milestones`, { name: "Mine", dueDate: "2026-02-01" }).expect(404);
      await call(role, "post", `/projects/${id}/features`, { name: "Mine" }).expect(404);
    }
    const seen = await read(projectPageSchema, call("PROJECT_MANAGER", "get", "/projects?search=Hidden"));
    expect(seen.total).toBe(0);
    const all = await read(projectPageSchema, call("ADMIN", "get", "/projects?search=Hidden"));
    expect(all.total).toBe(1);
  });

  it("does not show employee details to viewers", async () => {
    const seen = await read(members, call("VIEWER", "get", `/projects/${projectId}/members`));
    expect(seen).toHaveLength(5);
    expect(seen.every((member) => member.staffing === null)).toBe(true);
    const staffed = await read(members, call("DEVELOPER", "get", `/projects/${projectId}/members`));
    expect(staffed.every((member) => member.staffing !== null)).toBe(true);
  });
});

describe("creating projects", () => {
  it("saves every field, the team, the original deadline and the first event together", async () => {
    const created = await read(
      projectDetailsSchema,
      call("PROJECT_MANAGER", "post", "/projects", newProject({
        key: "full1",
        description: "Everything",
        status: "ACTIVE",
        priority: "HIGH",
        forecastDate: "2026-07-15",
        members: [{ userId: people.DEVELOPER.id, role: "DEVELOPER", allocationPercent: 60 }],
      })),
    );
    expect(created).toMatchObject({
      key: "FULL1",
      name: "Test project",
      client: "Client",
      description: "Everything",
      status: "ACTIVE",
      priority: "HIGH",
      startDate: "2026-01-10",
      endDate: "2026-06-30",
      originalEndDate: "2026-06-30",
      forecastDate: "2026-07-15",
      isArchived: false,
      manager: { id: people.PROJECT_MANAGER.id },
      progress: { completedTasks: 0, eligibleTasks: 0, percent: null },
    });
    const team = await read(members, call("ADMIN", "get", `/projects/${created.id}/members`));
    expect(new Set(team.map((member) => member.user.id))).toEqual(new Set([people.PROJECT_MANAGER.id, people.DEVELOPER.id]));
    expect(team.find((member) => member.user.id === people.DEVELOPER.id)).toMatchObject({ role: "DEVELOPER", isManager: false, staffing: { allocationPercent: 60 } });
    expect(await actions(created.id)).toEqual([["CREATED", null]]);
  });

  it("uses defaults, and keeps the creator in a project that a colleague manages", async () => {
    const created = await read(projectDetailsSchema, call("PROJECT_MANAGER", "post", "/projects", newProject({ managerId: people.ADMIN.id })));
    expect(created).toMatchObject({ status: "PLANNING", priority: "MEDIUM", description: "", forecastDate: null });
    expect(created.members.map((member) => member.id)).toContain(people.PROJECT_MANAGER.id);
  });

  it("names the field that is wrong, and saves nothing", async () => {
    await createProject({ key: "TAKEN" });
    const before = await prisma.project.count({ where: { organizationId: company.organizationId } });
    const cases: [object, number, string][] = [
      [{ key: "taken" }, 409, "key"],
      [{ key: "1A" }, 400, "key"],
      [{ endDate: "2026-01-09" }, 400, "endDate"],
      [{ endDate: "2026-02-30" }, 400, "endDate"],
      [{ forecastDate: "2026-01-09" }, 400, "forecastDate"],
      [{ managerId: people.DEVELOPER.id }, 400, "managerId"],
      [{ managerId: foreignerId }, 400, "managerId"],
      [{ members: [{ userId: foreignerId }] }, 400, "members"],
    ];
    for (const [extra, status, path] of cases) {
      const response = await call("ADMIN", "post", "/projects", newProject(extra));
      expect(response.status, path).toBe(status);
      expect(failedField(response)).toBe(path);
    }
    await call("ADMIN", "post", "/projects", newProject({ organizationId: other.organizationId })).expect(400);
    expect(await prisma.project.count({ where: { organizationId: company.organizationId } })).toBe(before);
  });

  it("lets another company use the same key", async () => {
    const created = await createProject({ key: "FOREIGN" });
    expect(created.key).toBe("FOREIGN");
  });
});

describe("listing projects", () => {
  it("searches, filters, sorts and pages", async () => {
    await createProject({ name: "List Beta", client: "Zebra_1", status: "AT_RISK", priority: "LOW", endDate: "2026-03-01" });
    await createProject({ name: "List Alpha", client: "Zebra 1", status: "ACTIVE", priority: "URGENT", endDate: "2026-04-01" });
    const names = async (query: string) =>
      (await read(projectPageSchema, call("TESTER", "get", `/projects?${query}`))).items.map((project) => project.name);

    expect(await names("search=list")).toEqual(["List Alpha", "List Beta"]);
    expect(await names("search=zebra_")).toEqual(["List Beta"]);
    expect(await names("search=list&status=AT_RISK")).toEqual(["List Beta"]);
    expect(await names("search=list&priority=URGENT")).toEqual(["List Alpha"]);
    expect(await names("search=list&sortBy=endDate")).toEqual(["List Beta", "List Alpha"]);
    expect(await names("search=list&sortBy=priority")).toEqual(["List Alpha", "List Beta"]);
    expect(await names("search=list&pageSize=1&page=2")).toEqual(["List Beta"]);
    expect((await read(projectPageSchema, call("TESTER", "get", "/projects?search=list&pageSize=1"))).total).toBe(2);
    await call("TESTER", "get", "/projects?sortBy=managerId").expect(400);
  });
});

describe("updating projects", () => {
  it("changes details, status and priority, and records each change once", async () => {
    const { id } = await createProject();
    const changes = { name: "Renamed", client: "New client", description: "New text", status: "AT_RISK", priority: "URGENT" };
    const updated = await read(projectDetailsSchema, call("PROJECT_MANAGER", "patch", `/projects/${id}`, changes));
    expect(updated).toMatchObject(changes);
    // Sending the same values again is not a change.
    await call("PROJECT_MANAGER", "patch", `/projects/${id}`, changes).expect(200);
    const events = await actions(id);
    expect(events).toHaveLength(4);
    expect(events).toEqual(expect.arrayContaining([["DETAILS_EDITED", null], ["STATUS_CHANGED", "AT_RISK"], ["PRIORITY_CHANGED", "URGENT"]]));
    await call("PROJECT_MANAGER", "patch", `/projects/${id}`, { key: "OTHER" }).expect(400);
  });

  it.each(["PLANNING", "ACTIVE", "AT_RISK", "ON_HOLD", "COMPLETED", "CANCELLED"])("accepts the status %s", async (status) => {
    const { id } = await createProject({ status: status === "PLANNING" ? "ACTIVE" : "PLANNING" });
    expect((await read(projectDetailsSchema, call("ADMIN", "patch", `/projects/${id}`, { status }))).status).toBe(status);
  });

  it("hands the project to another manager, who joins the team", async () => {
    const { id } = await createProject();
    const updated = await read(projectDetailsSchema, call("PROJECT_MANAGER", "patch", `/projects/${id}`, { managerId: people.ADMIN.id }));
    expect(updated.manager.id).toBe(people.ADMIN.id);
    expect(updated.members.map((member) => member.id)).toEqual(expect.arrayContaining([people.ADMIN.id, people.PROJECT_MANAGER.id]));
    const refused = await call("PROJECT_MANAGER", "patch", `/projects/${id}`, { managerId: people.VIEWER.id }).expect(400);
    expect(failedField(refused)).toBe("managerId");
  });

  it("archives a project: hidden from lists, read-only, and restorable", async () => {
    const { id } = await createProject({ name: "To archive" });
    await addTask(id, "BACKLOG", { assigneeId: people.TEAM_LEAD.id });
    const openTasks = async () => (await read(userWorkSchema, call("ADMIN", "get", `/users/${people.TEAM_LEAD.id}/work`))).workload.openTasks;
    const count = async (query: string) => (await read(projectPageSchema, call("PROJECT_MANAGER", "get", `/projects?search=To archive${query}`))).total;
    const before = await openTasks();

    const archived = await read(projectDetailsSchema, call("PROJECT_MANAGER", "patch", `/projects/${id}`, { isArchived: true }));
    expect(archived.isArchived).toBe(true);
    expect(archived.archivedAt).not.toBeNull();
    expect([await count(""), await count("&archived=true")]).toEqual([0, 1]);
    expect(await openTasks()).toBe(before - 1);
    expect(await read(z.array(projectDeadlineSchema), call("ADMIN", "get", `/projects/${id}/deadlines`))).toEqual([]);

    await call("ADMIN", "patch", `/projects/${id}`, { name: "Changed" }).expect(409);
    await call("ADMIN", "post", `/projects/${id}/members`, { userId: people.ADMIN.id }).expect(409);
    await call("ADMIN", "delete", `/projects/${id}/members/${people.DEVELOPER.id}`).expect(409);
    await call("ADMIN", "post", `/projects/${id}/milestones`, { name: "Late", dueDate: "2026-02-01" }).expect(409);
    await call("ADMIN", "post", `/projects/${id}/features`, { name: "Late" }).expect(409);

    await call("PROJECT_MANAGER", "patch", `/projects/${id}`, { isArchived: false }).expect(200);
    expect([await count(""), await count("&archived=true")]).toEqual([1, 0]);
    expect((await actions(id)).slice(0, 2)).toEqual([["UNARCHIVED", null], ["ARCHIVED", null]]);
  });
});

describe("deadlines", () => {
  const changesOf = async (projectId: string) =>
    (await read(deadlineChangePageSchema, call("DEVELOPER", "get", `/projects/${projectId}/deadline-changes`))).items;

  it("revises the delivery date with a reason and keeps the original", async () => {
    const { id } = await createProject();
    const refused = await call("PROJECT_MANAGER", "patch", `/projects/${id}`, { endDate: "2026-07-31" }).expect(400);
    expect(failedField(refused)).toBe("reason");
    expect((await read(projectDetailsSchema, call("ADMIN", "get", `/projects/${id}`))).endDate).toBe("2026-06-30");

    await call("PROJECT_MANAGER", "patch", `/projects/${id}`, { endDate: "2026-07-31", reason: "Scope grew" }).expect(200);
    const updated = await read(projectDetailsSchema, call("ADMIN", "patch", `/projects/${id}`, { endDate: "2026-08-15", reason: "Client holiday" }));
    expect(updated).toMatchObject({ endDate: "2026-08-15", originalEndDate: "2026-06-30" });

    const history = await changesOf(id);
    expect(history).toMatchObject([
      { kind: "DEADLINE", previousDate: "2026-07-31", newDate: "2026-08-15", reason: "Client holiday", changedBy: { id: people.ADMIN.id }, target: { type: "PROJECT", id } },
      { kind: "DEADLINE", previousDate: "2026-06-30", newDate: "2026-07-31", reason: "Scope grew", changedBy: { id: people.PROJECT_MANAGER.id } },
      { kind: "DEADLINE", previousDate: null, newDate: "2026-06-30", reason: null },
    ]);
    expect(Date.now() - new Date(history[0]?.changedAt ?? 0).getTime()).toBeLessThan(120_000);
    expect(await actions(id)).toContainEqual(["DUE_DATE_CHANGED", "2026-08-15"]);
  });

  it("keeps the forecast apart from the agreed date", async () => {
    const { id } = await createProject();
    const patch = (body: object) => read(projectDetailsSchema, call("PROJECT_MANAGER", "patch", `/projects/${id}`, body));
    expect(failedField(await call("PROJECT_MANAGER", "patch", `/projects/${id}`, { forecastDate: "2026-07-10" }).expect(400))).toBe("reason");
    expect(await patch({ forecastDate: "2026-07-10", reason: "Late supplier" })).toMatchObject({ endDate: "2026-06-30", forecastDate: "2026-07-10" });
    // Agreeing on the forecast date leaves nothing to forecast.
    expect(await patch({ endDate: "2026-07-10", reason: "Agreed with client" })).toMatchObject({ endDate: "2026-07-10", forecastDate: null, originalEndDate: "2026-06-30" });
    expect((await changesOf(id)).filter((change) => change.kind === "FORECAST").map((change) => change.newDate)).toEqual(
      expect.arrayContaining([null, "2026-07-10"]),
    );
  });

  it("refuses dates before the start", async () => {
    const { id } = await createProject();
    const cases: [object, string][] = [
      [{ endDate: "2026-01-01", reason: "Earlier" }, "endDate"],
      [{ forecastDate: "2026-01-01", reason: "Earlier" }, "forecastDate"],
      [{ startDate: "2026-09-01" }, "startDate"],
    ];
    for (const [body, path] of cases) {
      expect(failedField(await call("ADMIN", "patch", `/projects/${id}`, body).expect(400))).toBe(path);
    }
    expect(await changesOf(id)).toHaveLength(1);
  });

  it("lists unfinished work by date, overdue first, until the project is closed", async () => {
    const { id } = await createProject({ endDate: "2030-01-01" });
    await addTask(id, "IN_PROGRESS", { title: "Overdue", dueDate: "2020-01-01", assigneeId: people.DEVELOPER.id });
    await addTask(id, "COMPLETED", { title: "Done", dueDate: "2020-01-01" });
    await addTask(id, "CANCELLED", { title: "Dropped", dueDate: "2020-01-01" });
    await call("ADMIN", "post", `/projects/${id}/milestones`, { name: "Beta", dueDate: "2028-01-01" }).expect(201);
    const list = () => read(z.array(projectDeadlineSchema), call("VIEWER", "get", `/projects/${id}/deadlines`));
    expect((await list()).map((item) => [item.type, item.name])).toEqual([["TASK", "Overdue"], ["MILESTONE", "Beta"], ["PROJECT", "Test project"]]);
    await call("ADMIN", "patch", `/projects/${id}`, { status: "CANCELLED" }).expect(200);
    expect(await list()).toEqual([]);
  });
});

describe("team", () => {
  it("adds, updates and removes members, and brings them back", async () => {
    const { id } = await read(projectDetailsSchema, call("PROJECT_MANAGER", "post", "/projects", newProject()));
    const developer = people.DEVELOPER.id;
    const path = `/projects/${id}/members`;
    await call("DEVELOPER", "get", `/projects/${id}`).expect(404);

    const added = await read(members, call("PROJECT_MANAGER", "post", path, { userId: developer, role: "TESTER", allocationPercent: 40 }));
    expect(added.find((member) => member.user.id === developer)).toMatchObject({ role: "TESTER", staffing: { allocationPercent: 40 } });
    await call("DEVELOPER", "get", `/projects/${id}`).expect(200);
    await call("PROJECT_MANAGER", "post", path, { userId: developer }).expect(409);

    const changed = await read(members, call("PROJECT_MANAGER", "patch", `${path}/${developer}`, { role: "DEVELOPER", allocationPercent: null }));
    expect(changed.find((member) => member.user.id === developer)).toMatchObject({ role: "DEVELOPER", staffing: { allocationPercent: null } });

    await call("PROJECT_MANAGER", "delete", `${path}/${developer}`).expect(200);
    await call("DEVELOPER", "get", `/projects/${id}`).expect(404);
    await call("PROJECT_MANAGER", "delete", `${path}/${developer}`).expect(404);
    await call("PROJECT_MANAGER", "patch", `${path}/${developer}`, { role: "TESTER" }).expect(404);
    await call("PROJECT_MANAGER", "post", path, { userId: developer }).expect(201);
    await call("DEVELOPER", "get", `/projects/${id}`).expect(200);

    const names = (await actions(id)).map(([action]) => action);
    expect(names).toEqual(["MEMBER_ADDED", "MEMBER_REMOVED", "MEMBER_UPDATED", "MEMBER_ADDED", "CREATED"]);
  });

  it("refuses the manager's removal, outsiders and invalid percentages", async () => {
    const { id } = await createProject();
    await call("ADMIN", "delete", `/projects/${id}/members/${people.PROJECT_MANAGER.id}`).expect(409);
    await call("ADMIN", "post", `/projects/${id}/members`, { userId: foreignerId }).expect(400);
    const gone = await company.addUser("DEVELOPER", "gone");
    await prisma.user.update({ where: { id: gone.id }, data: { deactivatedAt: new Date() } });
    await call("ADMIN", "post", `/projects/${id}/members`, { userId: gone.id }).expect(400);
    await call("ADMIN", "patch", `/projects/${id}/members/${people.TESTER.id}`, { allocationPercent: 101 }).expect(400);
  });

  it("frees unfinished work when someone leaves, and keeps finished work theirs", async () => {
    const { id } = await createProject();
    const assigneeId = people.DEVELOPER.id;
    const open = await addTask(id, "IN_PROGRESS", { assigneeId });
    const done = await addTask(id, "COMPLETED", { assigneeId });
    const shared = await addTask(id, "TESTING", { assigneeId: people.TESTER.id });
    await prisma.taskCollaborator.create({ data: { taskId: shared, projectId: id, userId: assigneeId } });
    const milestone = await read(milestoneSchema, call("ADMIN", "post", `/projects/${id}/milestones`, { name: "Owned", dueDate: "2026-02-01", ownerId: assigneeId }));

    const team = await read(members, call("ADMIN", "get", `/projects/${id}/members`));
    expect(team.find((member) => member.user.id === assigneeId)?.responsibilities).toEqual({
      milestones: [{ id: milestone.id, name: "Owned" }],
      features: [],
      openTasks: 2,
      totalTasks: 3,
    });

    await call("PROJECT_MANAGER", "delete", `/projects/${id}/members/${assigneeId}`).expect(200);
    const tasks = new Map((await prisma.task.findMany({ where: { projectId: id }, include: { collaborators: true } })).map((task) => [task.id, task]));
    expect(tasks.get(open)?.assigneeId).toBeNull();
    expect(tasks.get(done)?.assigneeId).toBe(assigneeId);
    expect(tasks.get(shared)).toMatchObject({ assigneeId: people.TESTER.id, collaborators: [] });
    expect((await prisma.milestone.findUniqueOrThrow({ where: { id: milestone.id } })).ownerId).toBeNull();
  });

  it("shows total workload, but only from projects the viewer can reach", async () => {
    const lead = (await company.addUser("TEAM_LEAD", "busy")).id;
    const { id } = await createProject({ members: [{ userId: lead, allocationPercent: 50 }, { userId: people.TESTER.id }] });
    const secret = await read(projectDetailsSchema, call("ADMIN", "post", "/projects", newProject({ managerId: people.ADMIN.id, members: [{ userId: lead, allocationPercent: 70 }] })));
    await addTask(id, "BACKLOG", { assigneeId: lead });
    await addTask(secret.id, "BACKLOG", { assigneeId: lead, dueDate: "2020-01-01" });

    const workload = async (role: RoleKey) =>
      (await read(members, call(role, "get", `/projects/${id}/members`))).find((member) => member.user.id === lead)?.staffing?.workload;
    expect(await workload("ADMIN")).toEqual({ openTasks: 2, overdueTasks: 1, allocationPercent: 120 });
    expect(await workload("TESTER")).toEqual({ openTasks: 1, overdueTasks: 0, allocationPercent: 50 });
  });
});

describe("milestones", () => {
  it("creates, updates, completes, reopens and deletes", async () => {
    const { id } = await createProject();
    const path = `/projects/${id}/milestones`;
    const created = await read(
      milestoneSchema,
      call("PROJECT_MANAGER", "post", path, { name: "Beta", description: "First users", ownerId: people.TEAM_LEAD.id, startDate: "2026-02-01", dueDate: "2026-03-01" }),
    );
    expect(created).toMatchObject({ status: "PLANNED", owner: { id: people.TEAM_LEAD.id }, startDate: "2026-02-01", originalDueDate: "2026-03-01", completedOn: null });
    await call("PROJECT_MANAGER", "post", path, { name: "Beta", dueDate: "2026-03-01" }).expect(409);

    const one = `${path}/${created.id}`;
    const patch = (body: object) => read(milestoneSchema, call("PROJECT_MANAGER", "patch", one, body));
    expect(failedField(await call("PROJECT_MANAGER", "patch", one, { dueDate: "2026-04-01" }).expect(400))).toBe("reason");
    expect(await patch({ dueDate: "2026-04-01", reason: "More testing" })).toMatchObject({ dueDate: "2026-04-01", originalDueDate: "2026-03-01" });
    expect((await patch({ status: "COMPLETED", completedOn: "2026-03-20" })).completedOn).toBe("2026-03-20");
    expect((await patch({ name: "Beta 1" })).completedOn).toBe("2026-03-20");
    expect((await patch({ status: "IN_PROGRESS" })).completedOn).toBeNull();
    expect((await patch({ status: "COMPLETED" })).completedOn).toBe(new Date().toISOString().slice(0, 10));

    await addTask(id, "BACKLOG", { milestoneId: created.id });
    const feature = await read(featureSchema, call("PROJECT_MANAGER", "post", `/projects/${id}/features`, { name: "Search", milestoneId: created.id }));
    await call("PROJECT_MANAGER", "delete", one).expect(200);
    expect(await read(z.array(milestoneSchema), call("VIEWER", "get", path))).toEqual([]);
    expect((await read(z.array(featureSchema), call("VIEWER", "get", `/projects/${id}/features`)))).toMatchObject([{ id: feature.id, milestone: null }]);
    expect(await prisma.task.count({ where: { projectId: id, milestoneId: null } })).toBe(1);

    const names = (await actions(id)).map(([action]) => action);
    expect(names).toEqual(expect.arrayContaining(["MILESTONE_ADDED", "MILESTONE_COMPLETED", "MILESTONE_REOPENED", "MILESTONE_DELETED"]));
  });

  it("names the field that is wrong", async () => {
    const { id } = await createProject();
    const cases: [object, string][] = [
      [{ ownerId: people.ADMIN.id }, "ownerId"],
      [{ startDate: "2026-03-02" }, "dueDate"],
      [{ completedOn: "2026-02-01" }, "completedOn"],
      [{ status: "COMPLETED", completedOn: "2999-01-01" }, "completedOn"],
    ];
    for (const [extra, path] of cases) {
      const response = await call("ADMIN", "post", `/projects/${id}/milestones`, { name: "Wrong", dueDate: "2026-03-01", ...extra });
      expect(response.status, path).toBe(400);
      expect(failedField(response)).toBe(path);
    }
  });

  it("cannot reach a milestone through another project", async () => {
    const [first, second] = [await createProject(), await createProject()];
    const { id } = await read(milestoneSchema, call("ADMIN", "post", `/projects/${first.id}/milestones`, { name: "Mine", dueDate: "2026-03-01" }));
    await call("ADMIN", "patch", `/projects/${second.id}/milestones/${id}`, { name: "Moved" }).expect(404);
    await call("ADMIN", "delete", `/projects/${second.id}/milestones/${id}`).expect(404);
    const refused = await call("ADMIN", "post", `/projects/${second.id}/features`, { name: "Wrong", milestoneId: id }).expect(400);
    expect(failedField(refused)).toBe("milestoneId");
  });
});

describe("features and progress", () => {
  it("links tasks, moves them between features and frees them on deletion", async () => {
    const { id } = await createProject();
    const [first, second, third] = [await addTask(id, "BACKLOG"), await addTask(id, "COMPLETED"), await addTask(id, "BACKLOG")];
    const path = `/projects/${id}/features`;
    const search = await read(featureSchema, call("PROJECT_MANAGER", "post", path, { name: "Search", taskIds: [first, second, second] }));
    expect(search).toMatchObject({ status: "PLANNED", progress: { completedTasks: 1, eligibleTasks: 2, percent: 50 } });
    expect(search.tasks.map((task) => task.id)).toEqual([first, second]);

    const filters = await read(featureSchema, call("PROJECT_MANAGER", "post", path, { name: "Filters", taskIds: [second] }));
    const changed = await read(featureSchema, call("PROJECT_MANAGER", "patch", `${path}/${search.id}`, { name: "Find", status: "IN_PROGRESS", taskIds: [third] }));
    expect(changed).toMatchObject({ name: "Find", status: "IN_PROGRESS" });
    expect(changed.tasks.map((task) => task.id)).toEqual([third]);
    const links = new Map((await prisma.task.findMany({ where: { projectId: id } })).map((task) => [task.id, task.featureId]));
    expect([links.get(first), links.get(second), links.get(third)]).toEqual([null, filters.id, search.id]);

    const elsewhere = await addTask((await createProject()).id, "BACKLOG");
    expect(failedField(await call("ADMIN", "patch", `${path}/${search.id}`, { taskIds: [elsewhere] }).expect(400))).toBe("taskIds");
    await call("ADMIN", "post", path, { name: "Find" }).expect(409);

    await call("ADMIN", "delete", `${path}/${search.id}`).expect(200);
    expect(await prisma.task.count({ where: { projectId: id } })).toBe(3);
    expect(await prisma.task.count({ where: { projectId: id, featureId: null } })).toBe(2);
  });

  it("measures progress without cancelled and deleted tasks, and follows reopened ones", async () => {
    const { id } = await createProject();
    const milestone = await read(milestoneSchema, call("ADMIN", "post", `/projects/${id}/milestones`, { name: "Release", dueDate: "2026-03-01" }));
    const feature = await read(featureSchema, call("ADMIN", "post", `/projects/${id}/features`, { name: "Search", milestoneId: milestone.id }));
    const done = await addTask(id, "COMPLETED", { featureId: feature.id });
    await addTask(id, "IN_PROGRESS", { milestoneId: milestone.id });
    const dropped = await addTask(id, "CANCELLED", { featureId: feature.id });
    const deleted = await addTask(id, "COMPLETED");
    await prisma.task.update({ where: { id: deleted }, data: { deletedAt: new Date(), deletedById: people.ADMIN.id } });

    const percents = async () => {
      const project = await read(projectDetailsSchema, call("VIEWER", "get", `/projects/${id}`));
      const [milestoneNow] = await read(z.array(milestoneSchema), call("VIEWER", "get", `/projects/${id}/milestones`));
      const [featureNow] = await read(z.array(featureSchema), call("VIEWER", "get", `/projects/${id}/features`));
      const listed = await read(projectPageSchema, call("VIEWER", "get", `/projects?search=${project.key}`));
      expect(listed.items.find((item) => item.id === id)?.progress).toEqual(project.progress);
      return [project.progress.percent, milestoneNow?.progress.percent, featureNow?.progress.percent];
    };
    expect(await percents()).toEqual([50, 50, 100]);
    await setStatus(done, "IN_PROGRESS");
    expect(await percents()).toEqual([0, 0, 0]);
    await setStatus(done, "COMPLETED");
    expect(await percents()).toEqual([50, 50, 100]);
    // A cancelled task that comes back counts again.
    await setStatus(dropped, "BACKLOG");
    expect(await percents()).toEqual([33, 33, 50]);
  });

  it("finds tasks by title, reference and status", async () => {
    const { id, key } = await createProject();
    await addTask(id, "BACKLOG", { title: "First" });
    await addTask(id, "TESTING", { title: "Second", assigneeId: people.TESTER.id });
    const titles = async (query: string) =>
      (await read(projectTaskPageSchema, call("VIEWER", "get", `/projects/${id}/tasks?${query}`))).items.map((task) => task.title);
    expect(await titles("search=sec")).toEqual(["Second"]);
    expect(await titles(`search=${key}-1`)).toEqual(["First"]);
    expect(await titles("search=99999999999999")).toEqual([]);
    expect(await titles("status=TESTING")).toEqual(["Second"]);
  });
});

describe("at the same moment", () => {
  it("keeps the history complete when two people revise the same date", async () => {
    const { id } = await createProject();
    const revise = (role: RoleKey, endDate: string) => call(role, "patch", `/projects/${id}`, { endDate, reason: "Same moment" });
    const results = await Promise.all([revise("ADMIN", "2026-08-01"), revise("PROJECT_MANAGER", "2026-09-01")]);
    expect(results.map((response) => response.status)).toEqual([200, 200]);

    const { items } = await read(deadlineChangePageSchema, call("ADMIN", "get", `/projects/${id}/deadline-changes`));
    const current = (await read(projectDetailsSchema, call("ADMIN", "get", `/projects/${id}`))).endDate;
    // Each change starts where the one before ended.
    const steps = new Map(items.map((change) => [change.previousDate, change.newDate]));
    let date = steps.get(null);
    for (let step = 0; step < 2; step += 1) date = steps.get(date ?? null);
    expect(items).toHaveLength(3);
    expect(date).toBe(current);
  });
});
