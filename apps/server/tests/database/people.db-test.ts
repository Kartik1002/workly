// Tests employees, skills, pictures and workload against the database.

import {
  allocationPageSchema,
  AVATAR_MAX_BYTES,
  type CreateUserInput,
  ROLE_KEYS,
  type RoleKey,
  skillSchema,
  userDetailsSchema,
  userPageSchema,
  userWorkSchema,
} from "@workly/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { z } from "zod";

import { prisma } from "../../src/database/prisma.js";
import { app, createTestCompany, PASSWORD, signIn } from "./test-company.js";

type Company = Awaited<ReturnType<typeof createTestCompany>>;
type Project = Awaited<ReturnType<Company["addProject"]>>;
type Method = "get" | "post" | "patch" | "put" | "delete";

let company: Company;
let other: Company;
const people = {} as Record<RoleKey, { id: string; email: string; cookie: string }>;
let shared: Project;
let hidden: Project;
let foreigner: { id: string; email: string };
let foreignDepartmentId: string;
let foreignSkillId: string;

/** The smallest content that is recognised as a PNG. */
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

function call(role: RoleKey, method: Method, path: string, body?: object) {
  const pending = request(app)[method](`/api/v1${path}`).set("Cookie", people[role].cookie);
  return body ? pending.send(body) : pending;
}

/** Sends the request, checks the status and validates the payload against the shared contract. */
async function read<Schema extends z.ZodType>(schema: Schema, pending: request.Test, status = 200): Promise<z.output<Schema>> {
  const response = await pending;
  expect(response.status, response.text).toBe(status);
  return schema.parse((response.body as { data: unknown }).data);
}

const newEmployee = (name: string, extra: Partial<CreateUserInput> = {}): CreateUserInput => ({
  name,
  jobTitle: "Developer",
  email: `${name.toLowerCase().replaceAll(" ", ".")}-${people.ADMIN.email}`,
  roleId: company.roleIds.DEVELOPER,
  password: PASSWORD,
  ...extra,
});

const createEmployee = (name: string, extra?: Partial<CreateUserInput>) =>
  read(userDetailsSchema, call("ADMIN", "post", "/users", newEmployee(name, extra)), 201);
const createSkill = (name: string) => read(skillSchema, call("ADMIN", "post", "/skills", { name }), 201);
const namesFor = async (query: string) =>
  (await read(userPageSchema, call("ADMIN", "get", `/users?${query}`))).items.map((user) => user.name);

beforeAll(async () => {
  company = await createTestCompany();
  other = await createTestCompany();
  for (const role of ROLE_KEYS) {
    const user = await company.addUser(role);
    people[role] = { ...user, cookie: await signIn(user.email) };
  }
  foreigner = await other.addUser("ADMIN", "foreigner");
  const named = { organizationId: other.organizationId, name: "Foreign" };
  foreignDepartmentId = (await prisma.department.create({ data: named })).id;
  foreignSkillId = (await prisma.skill.create({ data: named })).id;

  // The developer is in both projects. The tester is only in the first one.
  shared = await company.addProject("SHARED", people.PROJECT_MANAGER.id, [people.DEVELOPER.id, people.TESTER.id]);
  hidden = await company.addProject("HIDDEN", people.ADMIN.id, [people.DEVELOPER.id]);
}, 120_000);

afterAll(async () => {
  await company.remove();
  await other.remove();
  await prisma.$disconnect();
}, 60_000);

describe.each(ROLE_KEYS)("%s", (role) => {
  const canRead = role === "VIEWER" ? 403 : 200;

  it("reads people only with permission, and always their own record", async () => {
    const target = people.TEAM_LEAD.id;
    for (const path of ["/users", `/users/${target}`, `/users/${target}/work`, `/users/${target}/allocations`, "/allocations", "/skills", "/departments"]) {
      const expected = role === "TEAM_LEAD" && path.includes(target) ? 200 : canRead;
      expect((await call(role, "get", path)).status, path).toBe(expected);
    }
    for (const suffix of ["", "/work", "/allocations"]) {
      expect((await call(role, "get", `/users/${people[role].id}${suffix}`)).status, suffix).toBe(200);
    }
  });

  it("changes people, pictures, skills and departments only as administrator", async () => {
    // Bodies and targets are invalid on purpose: 400, 404 and 409 mean that the permission check let the request pass.
    const target = people[role === "VIEWER" ? "TESTER" : "VIEWER"].id;
    const missing = "0199d9d2-7c11-7a4e-9a53-0d8a1f0e4c11";
    const changes: [Method, string, number][] = [
      ["post", "/users", 400],
      ["patch", `/users/${target}`, 400],
      ["put", `/users/${target}/avatar`, 400],
      ["delete", `/users/${missing}/avatar`, 404],
      ["post", "/skills", 400],
      ["patch", `/skills/${missing}`, 400],
      ["delete", `/skills/${missing}`, 404],
      ["post", "/departments", 400],
    ];
    for (const [method, path, passed] of changes) {
      const { status } = await call(role, method, path, method === "delete" ? undefined : {});
      expect(status, `${method} ${path}`).toBe(role === "ADMIN" ? passed : 403);
    }
  });
});

describe("employees", () => {
  it("creates, reads and updates every field", async () => {
    const [react, sql] = [await createSkill("React"), await createSkill("SQL")];
    const department = await prisma.department.create({ data: { organizationId: company.organizationId, name: "Engineering" } });
    const created = await createEmployee("Full Record", { departmentId: department.id, skillIds: [react.id, sql.id, sql.id], joinedAt: "2024-02-29" });
    expect(created).toMatchObject({
      department: { name: "Engineering" },
      role: { key: "DEVELOPER" },
      joinedAt: "2024-02-29",
      isActive: true,
      avatarUrl: null,
    });
    expect(created.skills.map((skill) => skill.name)).toEqual(["React", "SQL"]);

    const email = `changed-${created.email}`;
    const changes = { name: "New Name", jobTitle: "Tester", email, roleId: company.roleIds.TESTER, departmentId: null, skillIds: [sql.id], joinedAt: "2024-03-01" };
    await read(userDetailsSchema, call("ADMIN", "patch", `/users/${created.id}`, changes));
    const updated = await read(userDetailsSchema, call("DEVELOPER", "get", `/users/${created.id}`));
    expect(updated).toMatchObject({ name: "New Name", jobTitle: "Tester", email, department: null, joinedAt: "2024-03-01", role: { key: "TESTER" } });
    expect(updated.skills.map((skill) => skill.name)).toEqual(["SQL"]);

    // Sending one field leaves the others alone.
    const renamed = await read(userDetailsSchema, call("ADMIN", "patch", `/users/${created.id}`, { name: "Newer Name" }));
    expect(renamed).toEqual({ ...updated, name: "Newer Name" });
  });

  it("defaults the joining date to today", async () => {
    expect((await createEmployee("Joins Today")).joinedAt).toBe(new Date().toISOString().slice(0, 10));
  });

  it("names the field that is wrong", async () => {
    const cases: [object, number, string][] = [
      [{ email: "nobody" }, 400, "email"],
      [{ joinedAt: "2026-02-30" }, 400, "joinedAt"],
      [{ departmentId: foreignDepartmentId }, 400, "departmentId"],
      [{ skillIds: [foreignSkillId] }, 400, "skillIds"],
      [{ roleId: other.roleIds.DEVELOPER }, 400, "roleId"],
      [{ email: foreigner.email }, 409, "email"],
    ];
    for (const [extra, status, path] of cases) {
      const response = await call("ADMIN", "post", "/users", { ...newEmployee("Wrong Field"), ...extra });
      expect(response.status, path).toBe(status);
      expect((response.body as { error: { details: { path: string }[] } }).error.details[0]?.path).toBe(path);
    }
    await call("ADMIN", "patch", `/users/${people.VIEWER.id}`, { email: people.TESTER.email.toUpperCase() }).expect(409);
    expect(await namesFor("search=Wrong Field")).toEqual([]);
  });

  it("deactivates and reactivates without losing records", async () => {
    const employee = await createEmployee("Comes Back");
    await prisma.projectMember.create({ data: { projectId: shared.id, userId: employee.id, organizationId: company.organizationId } });
    const task = await shared.addTask({ assigneeId: employee.id });

    const left = await read(userDetailsSchema, call("ADMIN", "patch", `/users/${employee.id}`, { isActive: false }));
    expect(left.deactivatedAt).not.toBeNull();
    await request(app).post("/api/v1/auth/login").send({ email: employee.email, password: PASSWORD }).expect(401);
    const again = await read(userDetailsSchema, call("ADMIN", "patch", `/users/${employee.id}`, { isActive: false }));
    expect(again.deactivatedAt).toBe(left.deactivatedAt);

    const work = await read(userWorkSchema, call("ADMIN", "get", `/users/${employee.id}/work`));
    expect(work.workload.openTasks).toBe(1);
    const list = await read(allocationPageSchema, call("ADMIN", "get", "/allocations?search=Comes Back"));
    expect(list.total).toBe(0);

    const back = await read(userDetailsSchema, call("ADMIN", "patch", `/users/${employee.id}`, { isActive: true }));
    expect(back).toMatchObject({ isActive: true, deactivatedAt: null });
    await signIn(employee.email);
    expect((await prisma.task.findUniqueOrThrow({ where: { id: task.id } })).assigneeId).toBe(employee.id);
  });

  it("offers no way to delete people, and stops administrators from locking themselves out", async () => {
    await call("ADMIN", "delete", `/users/${people.DEVELOPER.id}`).expect(404);
    await expect(prisma.user.delete({ where: { id: people.DEVELOPER.id } })).rejects.toThrow();
    // With a second administrator, only the rule about one's own account can refuse this.
    await createEmployee("Second Admin", { roleId: company.roleIds.ADMIN });
    await call("ADMIN", "patch", `/users/${people.ADMIN.id}`, { isActive: false }).expect(409);
  });

  it("hides employees of another company", async () => {
    for (const suffix of ["", "/work", "/allocations", "/avatar"]) {
      await call("ADMIN", "get", `/users/${foreigner.id}${suffix}`).expect(404);
    }
    await call("ADMIN", "put", `/users/${foreigner.id}/avatar`).type("image/png").send(PNG).expect(404);
  });
});

describe("listing", () => {
  beforeAll(async () => {
    const [go, rust] = [await createSkill("Go"), await createSkill("Rust")];
    const { id: departmentId } = await prisma.department.create({ data: { organizationId: company.organizationId, name: "Listing" } });
    const both = [go.id, rust.id];
    await createEmployee("List Ann", { departmentId, skillIds: both, joinedAt: "2020-01-03" });
    await createEmployee("List Bob", { departmentId, skillIds: [go.id], joinedAt: "2020-01-01" });
    await createEmployee("List_Cy", { departmentId, joinedAt: "2020-01-02", roleId: company.roleIds.TESTER });
    const gone = await createEmployee("List Dee", { departmentId, joinedAt: "2020-01-01" });
    await call("ADMIN", "patch", `/users/${gone.id}`, { isActive: false }).expect(200);
  }, 60_000);

  it("searches name and email, taking wildcards literally", async () => {
    expect(await namesFor("search=list a")).toEqual(["List Ann"]);
    expect(await namesFor("search=list.bob")).toEqual(["List Bob"]);
    expect(await namesFor("search=List_")).toEqual(["List_Cy"]);
  });

  it("filters by department, role, status and all given skills", async () => {
    const departmentId = (await prisma.department.findFirstOrThrow({ where: { organizationId: company.organizationId, name: "Listing" } })).id;
    const skills = await prisma.skill.findMany({ where: { organizationId: company.organizationId, name: { in: ["Go", "Rust"] } }, orderBy: { name: "asc" } });
    const [go, rust] = skills.map((skill) => skill.id);

    expect(await namesFor(`departmentId=${departmentId}`)).toHaveLength(4);
    expect(await namesFor(`departmentId=${departmentId}&role=TESTER`)).toEqual(["List_Cy"]);
    expect(await namesFor(`departmentId=${departmentId}&status=DEACTIVATED`)).toEqual(["List Dee"]);
    expect(await namesFor(`departmentId=${departmentId}&status=ACTIVE`)).toHaveLength(3);
    expect(await namesFor(`skillIds=${go}`)).toEqual(["List Ann", "List Bob"]);
    expect(await namesFor(`skillIds=${go},${rust}`)).toEqual(["List Ann"]);
    // Another company's ID finds nobody instead of revealing anything.
    expect(await namesFor(`departmentId=${foreignDepartmentId}`)).toEqual([]);
  });

  it("sorts, and shows everyone exactly once across pages", async () => {
    const departmentId = (await prisma.department.findFirstOrThrow({ where: { organizationId: company.organizationId, name: "Listing" } })).id;
    const filter = `departmentId=${departmentId}`;
    expect((await namesFor(`${filter}&sortBy=joinedAt&sortDirection=desc`)).slice(0, 2)).toEqual(["List Ann", "List_Cy"]);
    expect(await namesFor(`${filter}&sortDirection=desc`)).toEqual((await namesFor(filter)).reverse());

    // Two people joined on the same day, so the pages also depend on the tie-breaker.
    const seen: string[] = [];
    for (const page of [1, 2, 3, 4]) {
      const result = await read(userPageSchema, call("ADMIN", "get", `/users?${filter}&sortBy=joinedAt&pageSize=1&page=${page}`));
      expect(result.total).toBe(4);
      seen.push(...result.items.map((user) => user.name));
    }
    expect(new Set(seen).size).toBe(4);
    expect(await namesFor(`${filter}&page=9`)).toEqual([]);
  });
});

describe("skills and departments", () => {
  it("creates, renames and refuses duplicates in any letter case", async () => {
    const skill = await createSkill("Figma");
    await call("ADMIN", "post", "/skills", { name: " FIGMA " }).expect(409);
    const renamed = await read(skillSchema, call("ADMIN", "patch", `/skills/${skill.id}`, { name: "figma" }));
    expect(renamed).toEqual({ id: skill.id, name: "figma", userCount: 0 });
    await createSkill("Sketch");
    await call("ADMIN", "patch", `/skills/${skill.id}`, { name: "sketch" }).expect(409);
    await call("ADMIN", "post", "/skills", { name: "  " }).expect(400);
  });

  it("deletes a skill only when nobody has it", async () => {
    const skill = await createSkill("COBOL");
    const employee = await createEmployee("Has Skill", { skillIds: [skill.id] });
    const refused = await call("ADMIN", "delete", `/skills/${skill.id}`).expect(409);
    expect(refused.text).toContain("1 person has this skill");
    await call("ADMIN", "patch", `/users/${employee.id}`, { skillIds: [] }).expect(200);
    await call("ADMIN", "delete", `/skills/${skill.id}`).expect(200);
    await call("ADMIN", "delete", `/skills/${skill.id}`).expect(404);
  });

  it("does not touch another company's skills", async () => {
    await call("ADMIN", "patch", `/skills/${foreignSkillId}`, { name: "Taken" }).expect(404);
    await call("ADMIN", "delete", `/skills/${foreignSkillId}`).expect(404);
    expect((await call("ADMIN", "get", "/skills")).text).not.toContain("Foreign");
  });

  it("creates departments with unique names", async () => {
    await call("ADMIN", "post", "/departments", { name: "Research" }).expect(201);
    await call("ADMIN", "post", "/departments", { name: "research" }).expect(409);
    expect((await call("DEVELOPER", "get", "/departments").expect(200)).text).toContain("Research");
  });
});

describe("profile pictures", () => {
  const upload = (data: Buffer, type = "image/png") =>
    call("ADMIN", "put", `/users/${people.TESTER.id}/avatar`).type(type).send(data);

  it("saves, serves and removes a picture", async () => {
    await upload(PNG).expect(200);
    const { avatarUrl } = await read(userDetailsSchema, call("DEVELOPER", "get", `/users/${people.TESTER.id}`));
    if (!avatarUrl) throw new Error("The picture has no address.");
    const picture = await request(app).get(avatarUrl).set("Cookie", people.DEVELOPER.cookie).expect(200);
    expect(picture.body).toEqual(PNG);
    expect(picture.headers).toMatchObject({
      "content-type": "image/png",
      "cross-origin-resource-policy": "same-site",
      "x-content-type-options": "nosniff",
    });
    await request(app).get(avatarUrl).expect(401);

    await call("ADMIN", "delete", `/users/${people.TESTER.id}/avatar`).expect(200);
    await call("DEVELOPER", "get", `/users/${people.TESTER.id}/avatar`).expect(404);
  });

  it.each(ROLE_KEYS)("lets %s change their own picture", async (role) => {
    const path = `/users/${people[role].id}/avatar`;
    await call(role, "put", path).type("image/png").send(PNG).expect(200);
    await call(role, "get", path).expect(200);
    await call(role, "delete", path).expect(200);
  });

  it("refuses files that are not pictures or are too large", async () => {
    await upload(Buffer.from("<script>alert(1)</script>")).expect(400);
    await upload(Buffer.from("<svg/>"), "image/svg+xml").expect(400);
    await upload(Buffer.concat([PNG, Buffer.alloc(AVATAR_MAX_BYTES)])).expect(413);
  });
});

describe("work and allocation", () => {
  beforeAll(async () => {
    const developerId = people.DEVELOPER.id;
    const audit = { createdById: people.ADMIN.id, updatedById: people.ADMIN.id };
    const feature = await prisma.feature.create({ data: { projectId: shared.id, name: "Search", ...audit } });
    const day = (offset: number) => new Date(new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10));

    const overdue = await shared.addTask({ assigneeId: developerId });
    await prisma.task.update({ where: { id: overdue.id }, data: { dueDate: day(-1), title: "Overdue", featureId: feature.id } });
    const soon = await shared.addTask({ assigneeId: people.TESTER.id, status: "TESTING" });
    await prisma.task.update({ where: { id: soon.id }, data: { dueDate: day(7), title: "Soon" } });
    await prisma.taskCollaborator.create({ data: { taskId: soon.id, projectId: shared.id, userId: developerId } });
    const done = await shared.addTask({ assigneeId: developerId });
    await prisma.task.update({ where: { id: done.id }, data: { status: "COMPLETED", completedAt: new Date(), dueDate: day(-5) } });
    await shared.addTask({ assigneeId: developerId, isDeleted: true });
    await hidden.addTask({ assigneeId: developerId });

    for (const [projectId, allocationPercent] of [[shared.id, 50], [hidden.id, 70]] as const) {
      await prisma.projectMember.update({ where: { projectId_userId: { projectId, userId: developerId } }, data: { allocationPercent } });
    }
  }, 60_000);

  const workFor = (role: RoleKey) => read(userWorkSchema, call(role, "get", `/users/${people.DEVELOPER.id}/work`));

  it("groups tasks by status and counts commitments", async () => {
    const { workload, tasksByStatus } = await workFor("ADMIN");
    expect(workload).toEqual({
      openTasks: 3,
      overdueTasks: 1,
      dueSoonTasks: 1,
      completedTasks: 1,
      managedProjects: 0,
      allocationPercent: 120,
    });
    expect(tasksByStatus.map((group) => [group.status, group.total])).toEqual([["BACKLOG", 2], ["TESTING", 1], ["COMPLETED", 1]]);
    // The nearest deadline comes first, and tasks without one come last.
    expect(tasksByStatus[0]?.tasks.map((task) => task.title)).toEqual(["Overdue", "Test"]);
    expect(tasksByStatus[1]?.tasks[0]).toMatchObject({ title: "Soon", isCollaborator: true, project: { key: "SHARED" } });
  });

  it("counts only projects that the viewer can reach", async () => {
    const seen = await workFor("TESTER");
    expect(seen.workload).toMatchObject({ openTasks: 2, allocationPercent: 50 });
    expect(JSON.stringify(seen)).not.toContain("HIDDEN");
    expect((await workFor("DEVELOPER")).workload.allocationPercent).toBe(120);
    expect((await workFor("TEAM_LEAD")).workload).toMatchObject({ openTasks: 0, allocationPercent: null });

    const list = await read(allocationPageSchema, call("TESTER", "get", "/allocations"));
    expect(new Set(list.items.map((item) => item.project.key))).toEqual(new Set(["SHARED"]));
  });

  it("lists who works on what", async () => {
    const own = await read(allocationPageSchema, call("ADMIN", "get", `/users/${people.DEVELOPER.id}/allocations`));
    expect(own.total).toBe(2);
    expect(own.items.find((item) => item.project.key === "SHARED")).toMatchObject({
      user: { id: people.DEVELOPER.id },
      projectRole: "CONTRIBUTOR",
      isManager: false,
      allocationPercent: 50,
      features: [{ name: "Search" }],
      taskCount: 3,
      openTaskCount: 2,
    });
    const managers = await read(allocationPageSchema, call("ADMIN", "get", "/allocations?search=project_manager"));
    expect(managers.items).toMatchObject([{ isManager: true, allocationPercent: null, project: { key: "SHARED" } }]);
    const first = await read(allocationPageSchema, call("ADMIN", "get", "/allocations?search=hidden&pageSize=1"));
    expect(first).toMatchObject({ total: 2, pageSize: 1 });
    expect(first.items).toHaveLength(1);
  });
});
