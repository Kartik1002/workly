// Tests tasks, subtasks, lists and the board against the database.

import {
  deletedTaskPageSchema,
  milestoneSchema,
  projectActivityPageSchema,
  ROLE_KEYS,
  type RoleKey,
  taskBoardSchema,
  type TaskDetails,
  taskDetailsSchema,
  taskPageSchema,
} from "@workly/shared";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { z } from "zod";

import { prisma } from "../../src/database/prisma.js";
import { app, createTestCompany, signIn } from "./test-company.js";

type Company = Awaited<ReturnType<typeof createTestCompany>>;
type Method = "get" | "post" | "patch" | "delete";
type Person = { id: string; email: string; cookie: string };

let company: Company;
let other: Company;
let people: Record<RoleKey, Person>;
/** In the company, but in no project. */
let outsider: Person;
let projectId: string;
let secondProjectId: string;
let foreignProjectId: string;
let foreignTaskId: string;

const missing = "0199d9d2-7c11-7a4e-9a53-0d8a1f0e4c11";

beforeAll(async () => {
  company = await createTestCompany();
  other = await createTestCompany();
  const addPerson = async (role: RoleKey, name?: string): Promise<Person> => {
    const user = await company.addUser(role, name);
    return { ...user, cookie: await signIn(user.email) };
  };
  const entries: [RoleKey, Person][] = [];
  for (const role of ROLE_KEYS) entries.push([role, await addPerson(role)]);
  people = Object.fromEntries(entries) as Record<RoleKey, Person>;
  outsider = await addPerson("DEVELOPER", "outsider");

  const team = ROLE_KEYS.filter((role) => role !== "ADMIN" && role !== "PROJECT_MANAGER").map((role) => people[role].id);
  projectId = (await company.addProject("MAIN", people.PROJECT_MANAGER.id, team)).id;
  secondProjectId = (await company.addProject("SECOND", people.PROJECT_MANAGER.id, [])).id;
  const foreigner = await other.addUser("ADMIN");
  const foreign = await other.addProject("MAIN", foreigner.id, []);
  foreignProjectId = foreign.id;
  foreignTaskId = (await foreign.addTask()).id;
}, 120_000);

afterAll(async () => {
  await company.remove();
  await other.remove();
  await prisma.$disconnect();
});

function callAs(cookie: string, method: Method, path: string, body?: object) {
  const pending = request(app)[method](`/api/v1${path}`).set("Cookie", cookie);
  return body ? pending.send(body) : pending;
}
const call = (role: RoleKey, method: Method, path: string, body?: object) => callAs(people[role].cookie, method, path, body);

/** Checks that the answer has the promised shape, and returns it. */
async function read<Schema extends z.ZodType>(schema: Schema, pending: request.Test): Promise<z.output<Schema>> {
  const response = await pending;
  expect(response.status, response.text).toBeLessThan(300);
  return schema.parse((response.body as { data: unknown }).data);
}

const failedField = (response: request.Response) =>
  (response.body as { error: { details?: { path: string }[] } }).error.details?.[0]?.path;

const createTask = (input: object = {}, role: RoleKey = "PROJECT_MANAGER") =>
  read(taskDetailsSchema, call(role, "post", "/tasks", { projectId, title: "Test task", ...input }));
const update = (id: string, input: object, role: RoleKey = "PROJECT_MANAGER") =>
  read(taskDetailsSchema, call(role, "patch", `/tasks/${id}`, input));
const statusOf = async (role: RoleKey, method: Method, path: string, body?: object) => (await call(role, method, path, body)).status;

/** Oldest first. */
const activityOf = async (id: string) =>
  (await read(projectActivityPageSchema, call("PROJECT_MANAGER", "get", `/tasks/${id}/activity?pageSize=100`))).items
    .map(({ action, detail }) => [action, detail])
    .reverse();

describe("creating", () => {
  it("saves every field and starts the histories", async () => {
    const milestone = await read(
      milestoneSchema,
      call("PROJECT_MANAGER", "post", `/projects/${projectId}/milestones`, { name: "Release", dueDate: "2026-09-01" }),
    );
    const task = await createTask({
      title: "  Build it  ",
      description: "Details",
      type: "IMPROVEMENT",
      priority: "CRITICAL",
      milestoneId: milestone.id,
      assigneeId: people.DEVELOPER.id,
      collaboratorIds: [people.TEAM_LEAD.id, people.TEAM_LEAD.id],
      reviewerId: people.TESTER.id,
      startDate: "2026-08-01",
      dueDate: "2026-08-20",
      estimateMinutes: 90,
    });
    expect(task).toMatchObject({
      title: "Build it",
      type: "IMPROVEMENT",
      priority: "CRITICAL",
      status: "ASSIGNED",
      milestone: { id: milestone.id },
      feature: null,
      assignee: { id: people.DEVELOPER.id },
      reviewer: { id: people.TESTER.id },
      startDate: "2026-08-01",
      dueDate: "2026-08-20",
      originalDueDate: "2026-08-20",
      estimateMinutes: 90,
      completedAt: null,
      createdBy: { id: people.PROJECT_MANAGER.id },
      updatedBy: { id: people.PROJECT_MANAGER.id },
    });
    expect(task.collaborators.map((person) => person.id)).toEqual([people.TEAM_LEAD.id]);
    expect(await activityOf(task.id)).toEqual([
      ["CREATED", null],
      ["ASSIGNEE_CHANGED", "developer"],
      ["REVIEWER_CHANGED", "tester"],
      ["COLLABORATOR_ADDED", "team_lead"],
    ]);
    expect(await prisma.taskStatusHistory.findMany({ where: { taskId: task.id } })).toMatchObject([{ fromStatus: null, toStatus: "ASSIGNED" }]);
  });

  it("starts in the backlog without an assignee", async () => {
    expect(await createTask()).toMatchObject({ status: "BACKLOG", type: "TASK", priority: "MEDIUM", assignee: null });
  });

  it("gives tasks created at the same moment different numbers", async () => {
    const tasks = await Promise.all([1, 2, 3, 4].map(() => createTask()));
    expect(new Set(tasks.map((task) => task.key)).size).toBe(4);
  });

  it("lets testers report bugs, but not plan them", async () => {
    const bug = { projectId, title: "It breaks", type: "BUG", priority: "HIGH" };
    expect(await read(taskDetailsSchema, call("TESTER", "post", "/tasks", bug))).toMatchObject({ type: "BUG", status: "BACKLOG" });
    expect(await statusOf("TESTER", "post", "/tasks", { ...bug, type: "TASK" })).toBe(403);
    expect(await statusOf("TESTER", "post", "/tasks", { ...bug, assigneeId: people.DEVELOPER.id })).toBe(403);
    expect(await statusOf("TESTER", "post", "/tasks", { ...bug, dueDate: "2026-09-01" })).toBe(403);
    expect(await statusOf("TESTER", "post", "/tasks", { ...bug, status: "COMPLETED" })).toBe(403);
  });

  it("refuses developers, viewers and projects out of reach", async () => {
    const task = { projectId, title: "Not allowed" };
    expect(await statusOf("DEVELOPER", "post", "/tasks", task)).toBe(403);
    expect(await statusOf("VIEWER", "post", "/tasks", task)).toBe(403);
    expect(await statusOf("TEAM_LEAD", "post", "/tasks", { ...task, projectId: secondProjectId })).toBe(404);
    expect(await statusOf("ADMIN", "post", "/tasks", { ...task, projectId: foreignProjectId })).toBe(404);
  });

  it("refuses invalid input", async () => {
    const attempt = async (input: object) => {
      const response = await call("PROJECT_MANAGER", "post", "/tasks", { projectId, title: "Valid title", ...input });
      return [response.status, failedField(response)];
    };
    expect(await attempt({ title: "ab" })).toEqual([400, "title"]);
    expect(await attempt({ startDate: "2026-08-02", dueDate: "2026-08-01" })).toEqual([400, "dueDate"]);
    expect(await attempt({ estimateMinutes: 0 })).toEqual([400, "estimateMinutes"]);
    expect(await attempt({ milestoneId: missing })).toEqual([400, "milestoneId"]);
    expect(await attempt({ featureId: missing })).toEqual([400, "featureId"]);
    expect(await attempt({ status: "ASSIGNED" })).toEqual([409, "assigneeId"]);
    expect((await attempt({ createdById: people.ADMIN.id }))[0]).toBe(400);
  });
});

describe("assigning", () => {
  it("accepts only active members of the project", async () => {
    const { id } = await createTask();
    const former = await company.addUser("DEVELOPER", "former");
    await prisma.projectMember.create({
      data: { projectId, userId: former.id, organizationId: company.organizationId, joinedAt: new Date("2026-01-01"), leftAt: new Date() },
    });
    const inactive = await company.addUser("DEVELOPER", "inactive");
    await prisma.projectMember.create({ data: { projectId, userId: inactive.id, organizationId: company.organizationId } });
    await prisma.user.update({ where: { id: inactive.id }, data: { deactivatedAt: new Date() } });

    for (const userId of [outsider.id, former.id, inactive.id, missing]) {
      for (const [field, value] of [["assigneeId", userId], ["reviewerId", userId], ["collaboratorIds", [userId]]] as const) {
        const response = await call("PROJECT_MANAGER", "patch", `/tasks/${id}`, { [field]: value });
        expect([response.status, failedField(response)]).toEqual([400, field]);
      }
      const subtask = await call("PROJECT_MANAGER", "post", `/tasks/${id}/subtasks`, { title: "Step", ownerId: userId });
      expect([subtask.status, failedField(subtask)]).toEqual([400, "ownerId"]);
    }
  });

  it("records who was assigned and moves the task out of and into the backlog", async () => {
    const { id } = await createTask();
    expect((await update(id, { assigneeId: people.DEVELOPER.id })).status).toBe("ASSIGNED");
    expect((await update(id, { assigneeId: people.TEAM_LEAD.id })).status).toBe("ASSIGNED");
    expect((await update(id, { assigneeId: null })).status).toBe("BACKLOG");
    const events = await activityOf(id);
    expect(events.filter(([action]) => action === "ASSIGNEE_CHANGED")).toEqual([
      ["ASSIGNEE_CHANGED", "developer"],
      ["ASSIGNEE_CHANGED", "team_lead"],
      ["ASSIGNEE_CHANGED", null],
    ]);
    expect(events.filter(([action]) => action === "STATUS_CHANGED")).toEqual([["STATUS_CHANGED", "ASSIGNED"], ["STATUS_CHANGED", "BACKLOG"]]);
  });

  it("keeps the assignee and the collaborators apart", async () => {
    const { id } = await createTask({ assigneeId: people.DEVELOPER.id, collaboratorIds: [people.TEAM_LEAD.id] });
    const response = await call("PROJECT_MANAGER", "patch", `/tasks/${id}`, { collaboratorIds: [people.DEVELOPER.id] });
    expect([response.status, failedField(response)]).toEqual([400, "collaboratorIds"]);
    const promoted = await update(id, { assigneeId: people.TEAM_LEAD.id });
    expect([promoted.assignee?.id, promoted.collaborators]).toEqual([people.TEAM_LEAD.id, []]);
    await update(id, { collaboratorIds: [people.DEVELOPER.id], reviewerId: people.TESTER.id });
    expect(await activityOf(id)).toEqual(
      expect.arrayContaining([
        ["COLLABORATOR_REMOVED", "team_lead"],
        ["COLLABORATOR_ADDED", "developer"],
        ["REVIEWER_CHANGED", "tester"],
      ]),
    );
  });

  it("takes open work back when someone leaves the project", async () => {
    const leaver = await company.addUser("DEVELOPER", "leaver");
    await call("PROJECT_MANAGER", "post", `/projects/${projectId}/members`, { userId: leaver.id }).expect(201);
    const waiting = await createTask({ assigneeId: leaver.id });
    const reviewed = await createTask({ reviewerId: leaver.id });
    const done = await createTask({ assigneeId: leaver.id, status: "COMPLETED" });
    const withStep = await read(
      taskDetailsSchema,
      call("PROJECT_MANAGER", "post", `/tasks/${reviewed.id}/subtasks`, { title: "Step", ownerId: leaver.id }),
    );
    expect(withStep.subtasks[0]?.owner?.id).toBe(leaver.id);

    await call("PROJECT_MANAGER", "delete", `/projects/${projectId}/members/${leaver.id}`).expect(200);
    const get = (id: string) => read(taskDetailsSchema, call("PROJECT_MANAGER", "get", `/tasks/${id}`));
    expect(await get(waiting.id)).toMatchObject({ assignee: null, status: "BACKLOG" });
    expect(await get(reviewed.id)).toMatchObject({ reviewer: null, subtasks: [{ owner: null }] });
    expect((await get(done.id)).assignee?.id).toBe(leaver.id);
  });
});

describe("changing", () => {
  it("records status, priority and deadline, and nothing when nothing changed", async () => {
    const { id } = await createTask({ dueDate: "2026-08-01" });
    const changed = await update(id, { status: "IN_PROGRESS", priority: "LOW", dueDate: "2026-08-10", reason: "Waiting for the client" });
    expect(changed).toMatchObject({ status: "IN_PROGRESS", priority: "LOW", dueDate: "2026-08-10", originalDueDate: "2026-08-01" });
    await update(id, { status: "IN_PROGRESS", priority: "LOW", dueDate: "2026-08-10", title: "Test task" });
    await update(id, { dueDate: null });
    await update(id, { title: "Another title" });
    const events = await activityOf(id);
    expect(events).toHaveLength(6);
    expect(events).toEqual(
      expect.arrayContaining([
        ["STATUS_CHANGED", "IN_PROGRESS"],
        ["PRIORITY_CHANGED", "LOW"],
        ["DUE_DATE_CHANGED", "2026-08-10"],
        ["DUE_DATE_CHANGED", null],
        ["DETAILS_EDITED", null],
      ]),
    );
    const dates = await prisma.deadlineChangeHistory.findMany({ where: { taskId: id }, orderBy: { createdAt: "asc" } });
    expect(dates.map((row) => [row.newDate?.toISOString().slice(0, 10) ?? null, row.reason])).toEqual([
      ["2026-08-01", null],
      ["2026-08-10", "Waiting for the client"],
      [null, null],
    ]);
  });

  it("sets the completion date, and clears it when reopened", async () => {
    const { id } = await createTask({ assigneeId: people.DEVELOPER.id });
    const { completedAt } = await update(id, { status: "COMPLETED" }, "DEVELOPER");
    expect(completedAt).not.toBeNull();
    expect((await update(id, { priority: "HIGH" })).completedAt).toBe(completedAt);
    expect((await update(id, { status: "IN_PROGRESS" }, "DEVELOPER")).completedAt).toBeNull();
  });

  it("replaces a milestone with a feature and the other way round", async () => {
    const milestone = await prisma.milestone.create({
      data: { projectId, name: "Placement", dueDate: new Date("2026-09-01"), createdById: people.ADMIN.id, updatedById: people.ADMIN.id },
    });
    const feature = await prisma.feature.create({
      data: { projectId, name: "Placement", milestoneId: milestone.id, createdById: people.ADMIN.id, updatedById: people.ADMIN.id },
    });
    const { id } = await createTask({ milestoneId: milestone.id });
    expect(await update(id, { featureId: feature.id })).toMatchObject({ feature: { id: feature.id }, milestone: { id: milestone.id } });
    expect(await update(id, { milestoneId: milestone.id })).toMatchObject({ feature: null, milestone: { id: milestone.id } });
    expect(await update(id, { milestoneId: null })).toMatchObject({ feature: null, milestone: null });
    expect(await statusOf("PROJECT_MANAGER", "patch", `/tasks/${id}`, { featureId: feature.id, milestoneId: milestone.id })).toBe(400);
  });

  it("does not move a task to another project", async () => {
    const { id } = await createTask();
    expect(await statusOf("PROJECT_MANAGER", "patch", `/tasks/${id}`, { projectId: secondProjectId })).toBe(400);
  });
});

describe("permissions", () => {
  let id: string;
  beforeEach(async () => {
    id = (await createTask({ assigneeId: people.DEVELOPER.id, reviewerId: people.TESTER.id, status: "IN_REVIEW" })).id;
  });

  it("checks every field against its own permission", async () => {
    const attempts: [object, RoleKey[]][] = [
      [{ title: "Changed" }, ["ADMIN", "PROJECT_MANAGER", "TEAM_LEAD"]],
      [{ priority: "HIGH" }, ["ADMIN", "PROJECT_MANAGER", "TEAM_LEAD"]],
      [{ reviewerId: people.TESTER.id }, ["ADMIN", "PROJECT_MANAGER", "TEAM_LEAD"]],
      [{ dueDate: "2026-10-01" }, ["ADMIN", "PROJECT_MANAGER"]],
      // One forbidden field is enough to refuse the whole change.
      [{ status: "IN_PROGRESS", title: "Changed" }, ["ADMIN", "PROJECT_MANAGER", "TEAM_LEAD"]],
    ];
    for (const [input, allowed] of attempts) {
      for (const role of ROLE_KEYS) {
        expect([role, input, await statusOf(role, "patch", `/tasks/${id}`, input)]).toEqual([role, input, allowed.includes(role) ? 200 : 403]);
      }
    }
  }, 120_000); // Thirty requests, one after another.

  it("lets workers and reviewers move the task as far as their part goes", async () => {
    const move = (role: RoleKey, status: string) => statusOf(role, "patch", `/tasks/${id}`, { status });
    expect(await move("VIEWER", "TESTING")).toBe(403);
    expect(await move("TESTER", "COMPLETED")).toBe(403);
    expect(await move("TESTER", "TESTING")).toBe(200);
    expect(await move("TESTER", "COMPLETED")).toBe(200);
    expect(await move("DEVELOPER", "CANCELLED")).toBe(403);
    expect(await move("DEVELOPER", "BLOCKED")).toBe(200);
    const others = (await createTask({ assigneeId: people.TEAM_LEAD.id })).id;
    expect(await statusOf("DEVELOPER", "patch", `/tasks/${others}`, { status: "IN_PROGRESS" })).toBe(403);
  });

  it("hides tasks out of reach", async () => {
    const hidden = (await createTask({ projectId: secondProjectId })).id;
    for (const [role, taskId] of [["TEAM_LEAD", hidden], ["ADMIN", foreignTaskId], ["ADMIN", missing]] as const) {
      expect(await statusOf(role, "get", `/tasks/${taskId}`)).toBe(404);
      expect(await statusOf(role, "get", `/tasks/${taskId}/activity`)).toBe(404);
      expect(await statusOf(role, "patch", `/tasks/${taskId}`, { title: "Changed" })).toBe(404);
      expect(await statusOf(role, "post", `/tasks/${taskId}/subtasks`, { title: "Step" })).toBe(404);
    }
    expect(await statusOf("ADMIN", "delete", `/tasks/${foreignTaskId}`)).toBe(404);
    expect((await callAs(outsider.cookie, "get", `/tasks/${id}`)).status).toBe(404);
    expect((await request(app).get(`/api/v1/tasks/${id}`)).status).toBe(401);
  });

  it("keeps tasks of an archived project readable, but unchangeable", async () => {
    const task = await createTask({ projectId: secondProjectId });
    await call("PROJECT_MANAGER", "patch", `/projects/${secondProjectId}`, { isArchived: true }).expect(200);
    const archived = await read(taskDetailsSchema, call("PROJECT_MANAGER", "get", `/tasks/${task.id}`));
    expect(archived.access).toEqual({ actions: [], statuses: [] });
    expect(await statusOf("PROJECT_MANAGER", "patch", `/tasks/${task.id}`, { title: "Changed" })).toBe(409);
    expect(await statusOf("PROJECT_MANAGER", "post", "/tasks", { projectId: secondProjectId, title: "New task" })).toBe(409);
    const all = await read(taskPageSchema, call("PROJECT_MANAGER", "get", "/tasks?pageSize=100"));
    expect(all.items.some((item) => item.id === task.id)).toBe(false);
    await call("PROJECT_MANAGER", "patch", `/projects/${secondProjectId}`, { isArchived: false }).expect(200);
  });
});

describe("subtasks", () => {
  const add = (taskId: string, input: object, role: RoleKey = "PROJECT_MANAGER") =>
    read(taskDetailsSchema, call(role, "post", `/tasks/${taskId}/subtasks`, input));

  it("creates, edits, completes and deletes them, and counts", async () => {
    const { id } = await createTask({ assigneeId: people.DEVELOPER.id });
    await add(id, { title: "First" }, "DEVELOPER");
    const { subtasks } = await add(id, { title: "Second", ownerId: people.TEAM_LEAD.id });
    expect(subtasks.map((subtask) => [subtask.title, subtask.status, subtask.owner?.id])).toEqual([
      ["First", "TODO", undefined],
      ["Second", "TODO", people.TEAM_LEAD.id],
    ]);
    const [first, second] = subtasks.map((subtask) => `/tasks/${id}/subtasks/${subtask.id}`) as [string, string];
    const change = (path: string, input: object) => read(taskDetailsSchema, call("PROJECT_MANAGER", "patch", path, input));
    await change(first, { title: "Renamed", ownerId: people.DEVELOPER.id, status: "IN_PROGRESS" });
    expect(await change(first, { status: "COMPLETED" })).toMatchObject({ subtaskCount: 2, completedSubtaskCount: 1 });
    expect(await change(first, { status: "TODO" })).toMatchObject({ completedSubtaskCount: 0 });
    const after = await read(taskDetailsSchema, call("PROJECT_MANAGER", "delete", second));
    expect(after.subtasks.map((subtask) => subtask.title)).toEqual(["Renamed"]);
    expect(await statusOf("PROJECT_MANAGER", "delete", second)).toBe(404);
    expect((await activityOf(id)).map(([action]) => action)).toEqual([
      "CREATED",
      "ASSIGNEE_CHANGED",
      "SUBTASK_ADDED",
      "SUBTASK_ADDED",
      "SUBTASK_UPDATED",
      "SUBTASK_COMPLETED",
      "SUBTASK_REOPENED",
      "SUBTASK_DELETED",
    ]);
  });

  it("lets an owner report progress and nothing else", async () => {
    const { id } = await createTask();
    const { subtasks } = await add(id, { title: "Check", ownerId: people.TESTER.id });
    const path = `/tasks/${id}/subtasks/${subtasks[0]?.id}`;
    const canSetStatus = async (role: RoleKey) =>
      (await read(taskDetailsSchema, call(role, "get", `/tasks/${id}`))).subtasks[0]?.canSetStatus;
    expect([await canSetStatus("TESTER"), await canSetStatus("DEVELOPER")]).toEqual([true, false]);
    expect(await statusOf("TESTER", "patch", path, { status: "COMPLETED" })).toBe(200);
    expect(await statusOf("TESTER", "patch", path, { status: "TODO", title: "Changed" })).toBe(403);
    expect(await statusOf("TESTER", "delete", path)).toBe(403);
    expect(await statusOf("DEVELOPER", "patch", path, { status: "TODO" })).toBe(403);
    // The address must name the task that the subtask belongs to.
    const other = await createTask();
    expect(await statusOf("PROJECT_MANAGER", "patch", `/tasks/${other.id}/subtasks/${subtasks[0]?.id}`, { status: "TODO" })).toBe(404);
  });
});

describe("trash", () => {
  it("hides a deleted task everywhere and brings it back complete", async () => {
    const { id, key } = await createTask({ title: "Thrown away", assigneeId: people.DEVELOPER.id });
    expect(await statusOf("TEAM_LEAD", "delete", `/tasks/${id}`)).toBe(403);
    expect(await statusOf("PROJECT_MANAGER", "delete", `/tasks/${id}`)).toBe(200);
    expect(await statusOf("PROJECT_MANAGER", "get", `/tasks/${id}`)).toBe(404);
    expect(await statusOf("PROJECT_MANAGER", "patch", `/tasks/${id}`, { title: "Changed" })).toBe(404);
    expect(await statusOf("PROJECT_MANAGER", "delete", `/tasks/${id}`)).toBe(404);
    expect((await read(taskPageSchema, call("PROJECT_MANAGER", "get", "/tasks?search=thrown"))).total).toBe(0);

    expect(await statusOf("TEAM_LEAD", "get", "/tasks/trash")).toBe(403);
    const trash = await read(deletedTaskPageSchema, call("PROJECT_MANAGER", "get", "/tasks/trash"));
    expect(trash.items[0]).toMatchObject({ id, key, deletedBy: { id: people.PROJECT_MANAGER.id } });
    expect(await statusOf("TEAM_LEAD", "post", `/tasks/${id}/restore`)).toBe(403);
    const restored = await read(taskDetailsSchema, call("PROJECT_MANAGER", "post", `/tasks/${id}/restore`));
    expect(restored).toMatchObject({ title: "Thrown away", status: "ASSIGNED", assignee: { id: people.DEVELOPER.id } });
    expect(await statusOf("PROJECT_MANAGER", "post", `/tasks/${id}/restore`)).toBe(404);
    expect((await activityOf(id)).map(([action]) => action)).toEqual(["CREATED", "ASSIGNEE_CHANGED", "DELETED", "RESTORED"]);
  });
});

describe("list and board", () => {
  let listId: string;
  let made: Record<"alpha" | "beta" | "gamma", TaskDetails>;
  beforeAll(async () => {
    const team = [people.DEVELOPER.id, people.TESTER.id];
    listId = (await company.addProject("LIST", people.PROJECT_MANAGER.id, team)).id;
    const add = (input: object) => createTask({ projectId: listId, ...input });
    made = {
      alpha: await add({ title: "Alpha 100%", type: "BUG", priority: "LOW", dueDate: "2026-05-01", assigneeId: people.DEVELOPER.id }),
      beta: await add({ title: "Beta", priority: "CRITICAL", dueDate: "2026-05-31", status: "IN_PROGRESS", reviewerId: people.TESTER.id }),
      gamma: await add({ title: "Gamma", priority: "HIGH", collaboratorIds: [people.DEVELOPER.id] }),
    };
  });
  const list = async (query: string, role: RoleKey = "PROJECT_MANAGER") =>
    (await read(taskPageSchema, call(role, "get", `/tasks?projectId=${listId}&${query}`))).items.map((task) => task.title.split(" ")[0]);

  it("filters", async () => {
    const sorted = "sortBy=title&sortDirection=asc";
    expect(await list(sorted)).toEqual(["Alpha", "Beta", "Gamma"]);
    expect(await list("status=IN_PROGRESS")).toEqual(["Beta"]);
    expect(await list("priority=HIGH")).toEqual(["Gamma"]);
    expect(await list("type=BUG")).toEqual(["Alpha"]);
    expect(await list(`assigneeId=${people.DEVELOPER.id}`)).toEqual(["Alpha"]);
    expect(await list(`assigneeId=none&${sorted}`)).toEqual(["Beta", "Gamma"]);
    // Both ends of the range are included, and tasks without a date are not.
    expect(await list(`dueFrom=2026-05-01&dueTo=2026-05-31&${sorted}`)).toEqual(["Alpha", "Beta"]);
    expect(await list("dueFrom=2026-05-02")).toEqual(["Beta"]);
    expect(await list("dueTo=2026-05-30")).toEqual(["Alpha"]);
    expect(await list("search=ALPHA")).toEqual(["Alpha"]);
    expect(await list("search=0%25")).toEqual(["Alpha"]);
    expect(await list("search=%25")).toEqual(["Alpha"]);
    expect(await list(`search=${made.beta.key}`)).toEqual(["Beta"]);
    expect(await list("search=OTHER-2")).toEqual([]);
    expect(await list("search=99999999999999")).toEqual([]);
    expect(await list("type=BUG&priority=HIGH")).toEqual([]);
    expect(await list(`mine=true&${sorted}`, "DEVELOPER")).toEqual(["Alpha", "Gamma"]);
    expect(await list("mine=true", "TESTER")).toEqual(["Beta"]);
  });

  it("sorts and pages", async () => {
    expect(await list("sortBy=priority&sortDirection=asc")).toEqual(["Beta", "Gamma", "Alpha"]);
    // Tasks without a date stay last in both directions.
    expect(await list("sortBy=dueDate&sortDirection=asc")).toEqual(["Alpha", "Beta", "Gamma"]);
    expect(await list("sortBy=dueDate&sortDirection=desc")).toEqual(["Beta", "Alpha", "Gamma"]);
    expect(await list("sortBy=title&sortDirection=asc&page=2&pageSize=2")).toEqual(["Gamma"]);
    for (const query of ["status=DONE", "sortBy=password", "dueFrom=tomorrow", "assigneeId=1", "pageSize=1000"]) {
      expect(await statusOf("PROJECT_MANAGER", "get", `/tasks?${query}`)).toBe(400);
    }
  });

  it("shows only projects within reach", async () => {
    expect(await list("", "TEAM_LEAD")).toEqual([]);
    const { items } = await read(taskPageSchema, call("TEAM_LEAD", "get", "/tasks?pageSize=100"));
    expect(new Set(items.map((task) => task.project.id))).toEqual(new Set([projectId]));
  });

  it("groups the board by status, with full counts and limited columns", async () => {
    await createTask({ projectId: listId, title: "Delta", priority: "LOW" });
    const board = await read(taskBoardSchema, call("DEVELOPER", "get", `/tasks/board?projectId=${listId}&limit=1`));
    expect(board.map((column) => [column.status, column.total, column.tasks.length])).toEqual([
      ["BACKLOG", 2, 1],
      ["ASSIGNED", 1, 1],
      ["IN_PROGRESS", 1, 1],
      ["IN_REVIEW", 0, 0],
      ["TESTING", 0, 0],
      ["BLOCKED", 0, 0],
      ["COMPLETED", 0, 0],
      ["CANCELLED", 0, 0],
    ]);
    // The most important card comes first, and each card says where this person may move it.
    expect(board[0]?.tasks[0]?.title).toBe("Gamma");
    expect(board[1]?.tasks[0]?.access.statuses).toContain("BLOCKED");
    expect(board[2]?.tasks[0]?.access.statuses).toEqual([]);
  });
});
