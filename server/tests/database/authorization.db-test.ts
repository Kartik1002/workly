// Tests who can reach and change what, including attempts to get around the rules.

import { type Permission, ROLE_KEYS, type RoleKey } from "@workly/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { prisma } from "../../src/database/prisma.js";
import {
  authorizeProject,
  authorizeStatusChange,
  authorizeTask,
  authorizeTaskCreation,
  authorizeTaskRestore,
} from "../../src/services/authorization.service.js";
import type { Actor } from "../../src/types/actor.js";
import { actorFor, app, createTestCompany, PASSWORD, signIn } from "./test-company.js";

type Company = Awaited<ReturnType<typeof createTestCompany>>;
type Project = Awaited<ReturnType<Company["addProject"]>>;
type Person = { id: string; email: string; cookie: string; actor: Actor };

let company: Company;
let otherCompany: Company;
let people: Record<RoleKey, Person>;
let project: Project;
let closedProject: Project;
let foreignProject: Project;
const tasks = { unassigned: "", deleted: "", closed: "", foreign: "" };
const ownTask = {} as Record<RoleKey, string>;

beforeAll(async () => {
  company = await createTestCompany();
  otherCompany = await createTestCompany();

  const entries: [RoleKey, Person][] = [];
  for (const role of ROLE_KEYS) {
    const user = await company.addUser(role);
    entries.push([role, { ...user, cookie: await signIn(user.email), actor: await actorFor(user.email) }]);
  }
  people = Object.fromEntries(entries) as Record<RoleKey, Person>;

  // The administrator is in no project. Everyone else is in the first one and not in the closed one.
  const outsider = await company.addUser("PROJECT_MANAGER", "outsider");
  const members = ROLE_KEYS.filter((role) => role !== "ADMIN" && role !== "PROJECT_MANAGER").map((role) => people[role].id);
  project = await company.addProject("OPEN", people.PROJECT_MANAGER.id, members);
  closedProject = await company.addProject("CLOSED", outsider.id, []);
  const foreignAdmin = await otherCompany.addUser("ADMIN");
  foreignProject = await otherCompany.addProject("OPEN", foreignAdmin.id, []);

  tasks.unassigned = (await project.addTask({ status: "TESTING" })).id;
  tasks.deleted = (await project.addTask({ isDeleted: true })).id;
  tasks.closed = (await closedProject.addTask()).id;
  tasks.foreign = (await foreignProject.addTask()).id;
  for (const role of ROLE_KEYS) {
    if (role !== "ADMIN") ownTask[role] = (await project.addTask({ status: "TESTING", assigneeId: people[role].id })).id;
  }
}, 120_000);

afterAll(async () => {
  await company.remove();
  await otherCompany.remove();
  await prisma.$disconnect();
});

const get = (role: RoleKey, path: string) => request(app).get(`/api/v1${path}`).set("Cookie", people[role].cookie);
const send = (role: RoleKey, method: "post" | "patch" | "put", path: string, body: object) =>
  request(app)[method](`/api/v1${path}`).set("Cookie", people[role].cookie).send(body);

/** 200 when allowed, otherwise the status of the refusal. */
async function outcome(check: Promise<unknown>): Promise<number> {
  try {
    await check;
    return 200;
  } catch (error) {
    return (error as { statusCode: number }).statusCode;
  }
}

/** Who may do each thing in a project they belong to. The administrator is not a member. */
const PROJECT_RULES: [string, (actor: Actor) => Promise<unknown>, RoleKey[]][] = [
  ["read the project", (actor) => authorizeProject(actor, project.id), [...ROLE_KEYS]],
  ...(
    [
      ["project:update", ["ADMIN", "PROJECT_MANAGER"]],
      ["project:manage_members", ["ADMIN", "PROJECT_MANAGER"]],
      ["milestone:manage", ["ADMIN", "PROJECT_MANAGER"]],
      ["project:delete", ["ADMIN"]],
      ["report:view", ["ADMIN", "PROJECT_MANAGER", "TEAM_LEAD"]],
    ] satisfies [Permission, RoleKey[]][]
  ).map(([permission, roles]): [string, (actor: Actor) => Promise<unknown>, RoleKey[]] => [
    permission,
    (actor) => authorizeProject(actor, project.id, permission),
    roles,
  ]),
  ["create a task or report a bug", (actor) => authorizeTaskCreation(actor, project.id), ["ADMIN", "PROJECT_MANAGER", "TEAM_LEAD", "TESTER"]],
  ["read a task", (actor) => authorizeTask(actor, tasks.unassigned), [...ROLE_KEYS]],
  ["edit a task", (actor) => authorizeTask(actor, tasks.unassigned, "EDIT"), ["ADMIN", "PROJECT_MANAGER", "TEAM_LEAD"]],
  ["assign a task", (actor) => authorizeTask(actor, tasks.unassigned, "ASSIGN"), ["ADMIN", "PROJECT_MANAGER", "TEAM_LEAD"]],
  ["change a deadline", (actor) => authorizeTask(actor, tasks.unassigned, "SET_DEADLINE"), ["ADMIN", "PROJECT_MANAGER"]],
  ["delete a task", (actor) => authorizeTask(actor, tasks.unassigned, "DELETE"), ["ADMIN", "PROJECT_MANAGER"]],
  ["restore a task", (actor) => authorizeTaskRestore(actor, tasks.deleted), ["ADMIN", "PROJECT_MANAGER"]],
  ["comment", (actor) => authorizeTask(actor, tasks.unassigned, "COMMENT"), ["ADMIN", "PROJECT_MANAGER", "TEAM_LEAD", "DEVELOPER", "TESTER"]],
  ["complete someone else's task", (actor) => authorizeStatusChange(actor, tasks.unassigned, "COMPLETED"), ["ADMIN", "PROJECT_MANAGER", "TEAM_LEAD"]],
];

describe.each(ROLE_KEYS)("%s", (role) => {
  it.each(PROJECT_RULES)("%s", async (_name, check, allowed) => {
    expect(await outcome(check(people[role].actor))).toBe(allowed.includes(role) ? 200 : 403);
  });

  it("manages people only as administrator", async () => {
    const { status } = await send(role, "patch", `/users/${people.VIEWER.id}`, { jobTitle: "Client" });
    expect(status).toBe(role === "ADMIN" ? 200 : 403);
    expect((await get(role, "/roles")).status).toBe(role === "ADMIN" ? 200 : 403);
    expect((await get(role, "/users")).status).toBe(role === "VIEWER" ? 403 : 200);
  });

  it("reaches other projects only as administrator, and never another company", async () => {
    const expected = role === "ADMIN" ? 200 : 404;
    expect((await get(role, `/projects/${closedProject.id}/access`)).status).toBe(expected);
    expect((await get(role, `/tasks/${tasks.closed}/access`)).status).toBe(expected);
    expect((await get(role, `/projects/${foreignProject.id}/access`)).status).toBe(404);
    expect((await get(role, `/tasks/${tasks.foreign}/access`)).status).toBe(404);
  });
});

describe("own tasks", () => {
  const own = (role: RoleKey, to: "IN_PROGRESS" | "BACKLOG") =>
    outcome(authorizeStatusChange(people[role].actor, ownTask[role], to));

  it("lets developers move them and add subtasks", async () => {
    expect(await own("DEVELOPER", "BACKLOG")).toBe(200);
    expect(await outcome(authorizeTask(people.DEVELOPER.actor, ownTask.DEVELOPER, "MANAGE_SUBTASKS"))).toBe(200);
    expect(await outcome(authorizeTask(people.DEVELOPER.actor, ownTask.DEVELOPER, "EDIT"))).toBe(403);
  });

  it("lets testers send work back, but not plan it", async () => {
    expect(await own("TESTER", "IN_PROGRESS")).toBe(200);
    expect(await own("TESTER", "BACKLOG")).toBe(403);
    expect(await outcome(authorizeTask(people.TESTER.actor, ownTask.TESTER, "ATTACH"))).toBe(200);
  });

  it("changes nothing for viewers", async () => {
    expect(await own("VIEWER", "IN_PROGRESS")).toBe(403);
  });
});

describe("attempts to get around the rules", () => {
  it("requires a session for every protected route", async () => {
    for (const path of ["/users", "/roles", `/projects/${project.id}/access`, `/tasks/${tasks.unassigned}/access`]) {
      await request(app).get(`/api/v1${path}`).expect(401);
    }
  });

  it("ignores a role sent by the client", async () => {
    const response = await get("DEVELOPER", "/roles?role=ADMIN").set("X-Role", "ADMIN");
    expect(response.status).toBe(403);
    await send("ADMIN", "patch", `/users/${people.VIEWER.id}`, { organizationId: otherCompany.organizationId }).expect(400);
  });

  it("hides people and roles of another company", async () => {
    const foreigner = await otherCompany.addUser("DEVELOPER", "foreigner");
    await send("ADMIN", "patch", `/users/${foreigner.id}`, { isActive: false }).expect(404);
    await send("ADMIN", "patch", `/users/${people.VIEWER.id}`, { roleId: otherCompany.roleIds.ADMIN }).expect(400);
    await send("ADMIN", "put", `/roles/${otherCompany.roleIds.VIEWER}/permissions`, { permissions: [] }).expect(404);
    const list = await get("ADMIN", `/users?search=${foreigner.email}`).expect(200);
    expect((list.body as { data: { total: number } }).data.total).toBe(0);
  });

  it("rejects malformed IDs and hides tasks in the trash", async () => {
    await get("ADMIN", "/tasks/1/access").expect(400);
    await get("ADMIN", `/tasks/${tasks.deleted}/access`).expect(404);
  });

  it("takes access away from someone who left the project", async () => {
    const leaver = await company.addUser("DEVELOPER", "left");
    await prisma.projectMember.create({
      data: { projectId: project.id, userId: leaver.id, organizationId: company.organizationId, leftAt: new Date(Date.now() + 1000) },
    });
    expect(await outcome(authorizeProject(await actorFor(leaver.email), project.id))).toBe(404);
  });

  it("stops a people manager from becoming an administrator", async () => {
    const lead = people.TEAM_LEAD;
    const roleUrl = `/roles/${company.roleIds.TEAM_LEAD}/permissions`;
    const roles = (await get("ADMIN", "/roles").expect(200)).body as { data: { key: string; permissions: Permission[] }[] };
    const before = roles.data.find((role) => role.key === "TEAM_LEAD")?.permissions ?? [];

    // The same session gains the permission at once, without signing in again.
    await send("ADMIN", "put", roleUrl, { permissions: [...before, "user:manage"] }).expect(200);
    await send("TEAM_LEAD", "patch", `/users/${people.VIEWER.id}`, { jobTitle: "Client" }).expect(200);
    await send("TEAM_LEAD", "patch", `/users/${lead.id}`, { roleId: company.roleIds.ADMIN }).expect(403);
    await send("TEAM_LEAD", "patch", `/users/${people.ADMIN.id}`, { isActive: false }).expect(403);
    await send("TEAM_LEAD", "post", "/users", {
      name: "Second account",
      jobTitle: "Test",
      email: `second-${lead.email}`,
      roleId: company.roleIds.ADMIN,
      password: PASSWORD,
    }).expect(403);

    await send("ADMIN", "put", roleUrl, { permissions: before }).expect(200);
    await send("TEAM_LEAD", "patch", `/users/${people.VIEWER.id}`, { jobTitle: "Client" }).expect(403);
  });

  it("keeps one administrator, and keeps that role complete", async () => {
    await send("ADMIN", "patch", `/users/${people.ADMIN.id}`, { isActive: false }).expect(409);
    await send("ADMIN", "patch", `/users/${people.ADMIN.id}`, { roleId: company.roleIds.VIEWER }).expect(409);
    await send("ADMIN", "put", `/roles/${company.roleIds.ADMIN}/permissions`, { permissions: [] }).expect(403);
    await get("ADMIN", "/auth/me").expect(200);
  });
});

describe("managing people", () => {
  it("creates an account that can sign in, refuses a used email, and ends access on deactivation", async () => {
    const input = {
      name: "New person",
      jobTitle: "Developer",
      email: `new-${people.VIEWER.email}`,
      roleId: company.roleIds.DEVELOPER,
      password: PASSWORD,
    };
    const created = await send("ADMIN", "post", "/users", input).expect(201);
    const { id } = (created.body as { data: { id: string } }).data;
    expect(created.text).not.toContain("argon2");
    await send("ADMIN", "post", "/users", { ...input, email: input.email.toUpperCase() }).expect(409);

    // A forgotten password is replaced by an administrator, which ends existing sessions.
    const oldCookie = await signIn(input.email);
    await send("ADMIN", "patch", `/users/${id}`, { password: "a replacement password" }).expect(200);
    await request(app).get("/api/v1/auth/me").set("Cookie", oldCookie).expect(401);

    const cookie = await signIn(input.email, "a replacement password");
    await send("ADMIN", "patch", `/users/${id}`, { isActive: false }).expect(200);
    await request(app).get("/api/v1/auth/me").set("Cookie", cookie).expect(401);
    expect(await prisma.session.count({ where: { userId: id } })).toBe(0);
  });
});
