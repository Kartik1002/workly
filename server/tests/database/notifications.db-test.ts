// Tests who is notified, and that reminders are sent once.

import {
  type Notification,
  notificationPageSchema,
  type NotificationTypeKey,
  ROLE_KEYS,
  type RoleKey,
  taskDetailsSchema,
  unreadCountSchema,
} from "@workly/shared";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { z } from "zod";

import { prisma } from "../../src/database/prisma.js";
import { addNotifications } from "../../src/services/notifications.service.js";
import { sendDeadlineReminders } from "../../src/services/reminders.service.js";
import { toDateOnly, todayIn } from "../../src/utils/dates.js";
import { app, createTestCompany, signIn } from "./test-company.js";

type Company = Awaited<ReturnType<typeof createTestCompany>>;
type Person = { id: string; email: string; cookie: string };
type Method = "get" | "post" | "patch" | "delete";

let company: Company;
let other: Company;
let people: Record<RoleKey, Person>;
/** In the company, but in no project. */
let outsider: Person;
let foreigner: Person;
let projectId: string;

const missing = "0199d9d2-7c11-7a4e-9a53-0d8a1f0e4c11";

beforeAll(async () => {
  company = await createTestCompany();
  other = await createTestCompany();
  const addPerson = async (home: Company, role: RoleKey, name?: string): Promise<Person> => {
    const user = await home.addUser(role, name);
    return { ...user, cookie: await signIn(user.email) };
  };
  const entries: [RoleKey, Person][] = [];
  for (const role of ROLE_KEYS) entries.push([role, await addPerson(company, role)]);
  people = Object.fromEntries(entries) as Record<RoleKey, Person>;
  outsider = await addPerson(company, "DEVELOPER", "outsider");
  foreigner = await addPerson(other, "ADMIN");
  // The administrator is not a member: they reach the project through their role.
  const team = ROLE_KEYS.filter((role) => role !== "ADMIN" && role !== "PROJECT_MANAGER").map((role) => people[role].id);
  projectId = (await company.addProject("MAIN", people.PROJECT_MANAGER.id, team)).id;
}, 90_000);
afterAll(async () => {
  await company.remove();
  await other.remove();
  await prisma.$disconnect();
}, 60_000);
beforeEach(async () => {
  await prisma.task.deleteMany({ where: { projectId } });
  await prisma.notification.deleteMany({ where: { project: { organizationId: company.organizationId } } });
});

function callAs(person: Person, method: Method, path: string, body?: object) {
  const pending = request(app)[method](`/api/v1/${path}`).set("Cookie", person.cookie);
  return body ? pending.send(body) : pending;
}
async function read<Schema extends z.ZodType>(schema: Schema, pending: request.Test): Promise<z.output<Schema>> {
  const response = await pending;
  expect(response.status, response.text).toBeLessThan(300);
  return schema.parse((response.body as { data: unknown }).data);
}

const createTask = (role: RoleKey, input: object = {}) =>
  read(taskDetailsSchema, callAs(people[role], "post", "tasks", { projectId, title: "Fix login", ...input }));
const updateTask = (role: RoleKey, id: string, input: object) =>
  read(taskDetailsSchema, callAs(people[role], "patch", `tasks/${id}`, input));
const list = (person: Person, query = "") => read(notificationPageSchema, callAs(person, "get", `notifications${query}`));
const typesOf = async (person: Person): Promise<NotificationTypeKey[]> => (await list(person)).items.map((item) => item.type);
const clear = () => prisma.notification.deleteMany({ where: { projectId } });
const countUnread = async (person: Person) => (await read(unreadCountSchema, callAs(person, "get", "notifications/unread-count"))).count;

/** Every person who has one of these, by role. */
async function recipientsOf(type: NotificationTypeKey): Promise<string[]> {
  const rows = await prisma.notification.findMany({ where: { projectId, type }, select: { recipientId: true } });
  return rows.map((row) => ROLE_KEYS.find((role) => people[role].id === row.recipientId) ?? "?").sort();
}

describe("changes to a task", () => {
  it("tells the assignee, reviewer and collaborators, with everything the screen needs", async () => {
    const task = await createTask("PROJECT_MANAGER", {
      assigneeId: people.DEVELOPER.id,
      reviewerId: people.TESTER.id,
      collaboratorIds: [people.TEAM_LEAD.id],
    });
    const [assigned] = (await list(people.DEVELOPER)).items;
    expect(assigned).toMatchObject({
      type: "ASSIGNED",
      title: "project_manager assigned you a task",
      description: `${task.key} Fix login`,
      actor: { id: people.PROJECT_MANAGER.id },
      project: { id: projectId, name: "MAIN" },
      task: { id: task.id, key: task.key, title: "Fix login" },
      readAt: null,
    });
    expect((await list(people.TESTER)).items.map((item) => item.title)).toEqual(["project_manager asked you to review a task"]);
    expect(await typesOf(people.TEAM_LEAD)).toEqual(["COLLABORATOR_ADDED"]);
  });

  it("tells nobody about their own action or about a change that changes nothing", async () => {
    const task = await createTask("TEAM_LEAD", { assigneeId: people.TEAM_LEAD.id });
    await updateTask("TEAM_LEAD", task.id, { assigneeId: people.TEAM_LEAD.id, title: "Fix the login" });
    expect(await prisma.notification.count({ where: { projectId } })).toBe(0);
  });

  it("reports a new due date to the people on the task", async () => {
    const task = await createTask("PROJECT_MANAGER", { assigneeId: people.DEVELOPER.id, collaboratorIds: [people.TESTER.id] });
    await clear();
    await updateTask("PROJECT_MANAGER", task.id, { dueDate: "2027-03-09" });
    expect(await recipientsOf("DEADLINE_CHANGED")).toEqual(["DEVELOPER", "TESTER"]);
    expect((await list(people.DEVELOPER)).items[0]?.title).toBe("project_manager changed a due date to Mar 9, 2027");
    await updateTask("PROJECT_MANAGER", task.id, { dueDate: null });
    expect((await list(people.DEVELOPER)).items[0]?.title).toBe("project_manager removed a due date");
  });

  it("sends a new assignee one message, not one for each field", async () => {
    const task = await createTask("PROJECT_MANAGER", { assigneeId: people.DEVELOPER.id });
    await clear();
    await updateTask("PROJECT_MANAGER", task.id, { assigneeId: people.TESTER.id, dueDate: "2027-03-09" });
    expect(await typesOf(people.TESTER)).toEqual(["ASSIGNED"]);
    expect(await typesOf(people.DEVELOPER)).toEqual([]);
  });

  it("reports completing and reopening to the team, the manager and whoever created it, administrators included", async () => {
    const task = await createTask("ADMIN", { assigneeId: people.DEVELOPER.id, reviewerId: people.TESTER.id });
    await updateTask("DEVELOPER", task.id, { status: "COMPLETED" });
    expect(await recipientsOf("COMPLETED")).toEqual(["ADMIN", "PROJECT_MANAGER", "TESTER"]);
    await updateTask("PROJECT_MANAGER", task.id, { status: "IN_PROGRESS" });
    expect(await recipientsOf("REOPENED")).toEqual(["ADMIN", "DEVELOPER", "TESTER"]);
    // Other moves are only in the activity.
    await clear();
    await updateTask("DEVELOPER", task.id, { status: "IN_REVIEW" });
    expect(await prisma.notification.count({ where: { projectId } })).toBe(0);
  });

  it("saves neither the change nor a notification when the change is refused", async () => {
    const task = await createTask("PROJECT_MANAGER");
    const response = await callAs(people.PROJECT_MANAGER, "patch", `tasks/${task.id}`, { assigneeId: people.DEVELOPER.id, startDate: "2027-02-02", dueDate: "2027-02-01" });
    expect(response.status).toBe(400);
    expect(await prisma.notification.count({ where: { projectId } })).toBe(0);
  });
});

describe("mentions", () => {
  it("tells each mentioned person once, and only new people after an edit", async () => {
    const task = await createTask("PROJECT_MANAGER");
    const response = await callAs(people.PROJECT_MANAGER, "post", `tasks/${task.id}/comments`, {
      body: "@developer and @project_manager, please look",
      mentionIds: [people.DEVELOPER.id, people.PROJECT_MANAGER.id],
    });
    expect(response.status).toBe(201);
    expect(await recipientsOf("MENTIONED")).toEqual(["DEVELOPER"]);
    // The text of the comment can still be deleted, so it is not copied.
    expect((await list(people.DEVELOPER)).items[0]?.description).toBe(`${task.key} Fix login`);

    const { id } = (response.body as { data: { id: string } }).data;
    const edited = await callAs(people.PROJECT_MANAGER, "patch", `tasks/${task.id}/comments/${id}`, {
      body: "@developer and @tester, please look",
      mentionIds: [people.DEVELOPER.id, people.TESTER.id],
    });
    expect(edited.status).toBe(200);
    expect(await recipientsOf("MENTIONED")).toEqual(["DEVELOPER", "TESTER"]);
  });
});

describe("recipients", () => {
  it("leaves out people who cannot open the project or are deactivated", async () => {
    const former = await company.addUser("DEVELOPER", "former");
    await prisma.projectMember.create({ data: { projectId, organizationId: company.organizationId, userId: former.id } });
    await prisma.user.update({ where: { id: former.id }, data: { deactivatedAt: new Date() } });
    const added = await addNotifications(prisma, [
      { type: "ASSIGNED", projectId, title: "t", description: "d", recipientIds: [outsider.id, former.id, people.DEVELOPER.id, people.DEVELOPER.id, null] },
    ]);
    expect(added).toBe(1);
    expect(await recipientsOf("ASSIGNED")).toEqual(["DEVELOPER"]);
  });
});

describe("ownership and read state", () => {
  async function assignTo(role: RoleKey): Promise<Notification> {
    await createTask("PROJECT_MANAGER", { assigneeId: people[role].id });
    const [notification] = (await list(people[role])).items;
    if (!notification) throw new Error("No notification was created.");
    return notification;
  }

  it("requires a session", async () => {
    for (const [method, path] of [["get", ""], ["get", "/unread-count"], ["patch", `/${missing}`], ["post", "/read-all"]] as const) {
      expect((await request(app)[method](`/api/v1/notifications${path}`).set("Origin", "http://localhost:3000")).status).toBe(401);
    }
  });

  it("shows and changes only the person's own, even for an administrator", async () => {
    const { id } = await assignTo("DEVELOPER");
    for (const person of [people.ADMIN, people.TESTER, foreigner]) {
      expect((await list(person)).total).toBe(0);
      expect(await countUnread(person)).toBe(0);
      const response = await callAs(person, "patch", `notifications/${id}`, { isRead: true });
      expect(response.status).toBe(404);
      expect((await callAs(person, "post", "notifications/read-all")).status).toBe(200);
    }
    expect(await countUnread(people.DEVELOPER)).toBe(1);
    expect((await callAs(people.DEVELOPER, "patch", `notifications/${missing}`, { isRead: true })).status).toBe(404);
  });

  it("does not accept a recipient or a read time from the client", async () => {
    const { id } = await assignTo("DEVELOPER");
    for (const body of [{ isRead: true, readAt: "2020-01-01T00:00:00Z" }, { isRead: true, recipientId: people.TESTER.id }, { isRead: "yes" }, {}]) {
      expect((await callAs(people.DEVELOPER, "patch", `notifications/${id}`, body)).status).toBe(400);
    }
    expect((await list(people.TESTER, `?recipientId=${people.DEVELOPER.id}`)).total).toBe(0);
  });

  it("marks one as read, keeps the first time, and can undo it", async () => {
    const { id } = await assignTo("DEVELOPER");
    const mark = async (isRead: boolean) => {
      expect((await callAs(people.DEVELOPER, "patch", `notifications/${id}`, { isRead })).status).toBe(200);
      return (await list(people.DEVELOPER)).items[0]?.readAt;
    };
    const first = await mark(true);
    expect(first).toBeTruthy();
    expect(await mark(true)).toBe(first);
    expect(await countUnread(people.DEVELOPER)).toBe(0);
    expect(await mark(false)).toBeNull();
    expect(await countUnread(people.DEVELOPER)).toBe(1);
  });

  it("filters, counts and pages, and marks everything as read", async () => {
    const { id } = await assignTo("DEVELOPER");
    await assignTo("DEVELOPER");
    await assignTo("DEVELOPER");
    await callAs(people.DEVELOPER, "patch", `notifications/${id}`, { isRead: true });

    expect((await list(people.DEVELOPER, "?filter=read")).items.map((item) => item.id)).toEqual([id]);
    expect((await list(people.DEVELOPER, "?filter=unread")).total).toBe(2);
    const pages = [await list(people.DEVELOPER, "?pageSize=2"), await list(people.DEVELOPER, "?pageSize=2&page=2")];
    expect(pages.map((page) => [page.items.length, page.total])).toEqual([[2, 3], [1, 3]]);
    expect(new Set(pages.flatMap((page) => page.items.map((item) => item.id))).size).toBe(3);

    await callAs(people.DEVELOPER, "post", "notifications/read-all");
    expect(await countUnread(people.DEVELOPER)).toBe(0);
    expect((await list(people.DEVELOPER, "?filter=unread")).total).toBe(0);
  });

  it("keeps the text but drops the links once the person cannot open them", async () => {
    const { task } = await assignTo("VIEWER");
    await prisma.task.update({ where: { id: task?.id ?? "" }, data: { deletedAt: new Date(), deletedById: people.ADMIN.id } });
    expect((await list(people.VIEWER)).items[0]).toMatchObject({ project: { id: projectId }, task: null });
    const membership = { where: { projectId_userId: { projectId, userId: people.VIEWER.id } } };
    await prisma.projectMember.update({ ...membership, data: { leftAt: new Date() } });
    expect((await list(people.VIEWER)).items[0]).toMatchObject({ type: "ASSIGNED", project: null, task: null });
    await prisma.projectMember.update({ ...membership, data: { leftAt: null } });
  });
});

describe("deadline reminders", () => {
  const day = (offset: number) => toDateOnly(todayIn("UTC", offset));
  const run = () => sendDeadlineReminders(company.organizationId);
  const remember = async (input: object) => {
    const task = await createTask("PROJECT_MANAGER", { assigneeId: people.DEVELOPER.id, ...input });
    await clear();
    return task;
  };

  it("reminds of tasks due today and tomorrow, and of overdue ones, but not of later or closed ones", async () => {
    await remember({ title: "Later", dueDate: day(2) });
    await remember({ title: "Undated" });
    await remember({ title: "Done", dueDate: day(-1), status: "COMPLETED" });
    await remember({ title: "Dropped", dueDate: day(-1), status: "CANCELLED" });
    await remember({ title: "Today", dueDate: day(0) });
    await remember({ title: "Tomorrow", dueDate: day(1) });
    await remember({ title: "Late", dueDate: day(-1), collaboratorIds: [people.TESTER.id] });
    await run();
    const rows = await prisma.notification.findMany({ where: { projectId }, select: { type: true, description: true, actorId: true } });
    expect(rows.every((row) => row.actorId === null)).toBe(true);
    expect([...new Set(rows.map((row) => `${row.type} ${row.description.split(" ")[1]}`))].sort()).toEqual(["DUE_SOON Today", "DUE_SOON Tomorrow", "OVERDUE Late"]);
    expect(await recipientsOf("OVERDUE")).toEqual(["DEVELOPER", "PROJECT_MANAGER", "TESTER"]);
  });

  it("sends each reminder once, also when two servers run at the same time", async () => {
    await remember({ dueDate: day(-1) });
    const added = await Promise.all([run(), run(), run()]);
    expect(added.reduce((sum, count) => sum + count, 0)).toBe(2);
    expect(await run()).toBe(0);
    // Reading it does not bring it back.
    await callAs(people.DEVELOPER, "post", "notifications/read-all");
    expect(await run()).toBe(0);
    expect(await recipientsOf("OVERDUE")).toEqual(["DEVELOPER", "PROJECT_MANAGER"]);
  });

  it("reminds again after a new deadline, and reminds a new assignee", async () => {
    const task = await remember({ dueDate: day(-2) });
    await run();
    await updateTask("PROJECT_MANAGER", task.id, { dueDate: day(-1) });
    expect(await run()).toBe(2);
    await updateTask("PROJECT_MANAGER", task.id, { assigneeId: people.TESTER.id });
    expect(await run()).toBe(1);
    expect(await recipientsOf("OVERDUE")).toEqual(["DEVELOPER", "DEVELOPER", "PROJECT_MANAGER", "PROJECT_MANAGER", "TESTER"]);
  });

  it("tells the manager when nobody is assigned", async () => {
    await remember({ assigneeId: null, dueDate: day(1) });
    await run();
    expect(await recipientsOf("DUE_SOON")).toEqual(["PROJECT_MANAGER"]);
  });

  it("ignores archived, finished and deleted projects and deleted tasks", async () => {
    const task = await remember({ dueDate: day(-1) });
    const hide = async (data: object, back: object) => {
      await prisma.project.update({ where: { id: projectId }, data });
      const added = await run();
      await prisma.project.update({ where: { id: projectId }, data: back });
      return added;
    };
    const by = people.ADMIN.id;
    expect(await hide({ archivedAt: new Date(), archivedById: by }, { archivedAt: null, archivedById: null })).toBe(0);
    expect(await hide({ deletedAt: new Date(), deletedById: by }, { deletedAt: null, deletedById: null })).toBe(0);
    expect(await hide({ status: "COMPLETED" }, { status: "ACTIVE" })).toBe(0);
    await prisma.task.update({ where: { id: task.id }, data: { deletedAt: new Date(), deletedById: by } });
    expect(await run()).toBe(0);
  });

  it("announces a milestone to its owner, the manager and the people working towards it, once per date", async () => {
    const audit = { projectId, createdById: people.PROJECT_MANAGER.id, updatedById: people.PROJECT_MANAGER.id };
    const milestone = await prisma.milestone.create({ data: { ...audit, name: "Beta", dueDate: todayIn("UTC", 7), ownerId: people.TEAM_LEAD.id } });
    await prisma.milestone.create({ data: { ...audit, name: "Far away", dueDate: todayIn("UTC", 8) } });
    const feature = await prisma.feature.create({ data: { ...audit, name: "Search", milestoneId: milestone.id } });
    await remember({ featureId: feature.id });
    await remember({ milestoneId: milestone.id, assigneeId: people.TESTER.id });
    await remember({ milestoneId: milestone.id, assigneeId: people.VIEWER.id, status: "COMPLETED" });

    expect(await run()).toBe(4);
    expect(await recipientsOf("MILESTONE_DUE")).toEqual(["DEVELOPER", "PROJECT_MANAGER", "TEAM_LEAD", "TESTER"]);
    expect((await list(people.DEVELOPER)).items[0]).toMatchObject({ description: "Beta (MAIN)", project: { id: projectId }, task: null });
    expect(await run()).toBe(0);
    await prisma.milestone.update({ where: { id: milestone.id }, data: { dueDate: todayIn("UTC", 3) } });
    expect(await run()).toBe(4);
    await prisma.milestone.update({ where: { id: milestone.id }, data: { status: "COMPLETED", completedOn: todayIn("UTC") } });
    await clear();
    expect(await run()).toBe(0);
  });
});
