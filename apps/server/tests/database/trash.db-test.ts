// Tests restoring, permanent deletion, the clean-up and the policy against the database.

import {
  deletedTaskPageSchema,
  projectActivityPageSchema,
  ROLE_KEYS,
  type RoleKey,
  taskDetailsSchema,
  trashPolicySchema,
} from "@workly/shared";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { z } from "zod";

import { prisma } from "../../src/database/prisma.js";
import { queueFileDeletions, removeQueuedFiles } from "../../src/services/file-deletions.service.js";
import * as projectChange from "../../src/services/project-change.service.js";
import * as storage from "../../src/services/storage.service.js";
import { cleanUpTrash } from "../../src/services/trash.service.js";
import { app, createTestCompany, signIn } from "./test-company.js";

/** The storage is replaced, so that its failures can be tested. collaboration.db-test.ts uses the real one. */
vi.mock("../../src/services/storage.service.js", { spy: true });
const removeFile = vi.mocked(storage.removeFile);
/** Works as always, until a test makes it fail. */
vi.mock("../../src/services/project-change.service.js", { spy: true });
const recordActivity = vi.mocked(projectChange.recordActivity);

type Company = Awaited<ReturnType<typeof createTestCompany>>;
type Project = Awaited<ReturnType<Company["addProject"]>>;
type Person = { id: string; email: string; cookie: string };
type Method = "get" | "post" | "put" | "patch" | "delete";

let company: Company;
let other: Company;
let people: Record<RoleKey, Person>;
let foreigner: Person;
let project: Project;
let foreignProject: Project;
/** For tasks created through the API, which counts their numbers itself. */
let apiProjectId: string;

const CONFIRMED = { confirmation: "DELETE" };
const missing = "0199d9d2-7c11-7a4e-9a53-0d8a1f0e4c11";

beforeAll(async () => {
  company = await createTestCompany();
  other = await createTestCompany();
  const addPerson = async (home: Company, role: RoleKey): Promise<Person> => {
    const user = await home.addUser(role);
    return { ...user, cookie: await signIn(user.email) };
  };
  const entries: [RoleKey, Person][] = [];
  for (const role of ROLE_KEYS) entries.push([role, await addPerson(company, role)]);
  people = Object.fromEntries(entries) as Record<RoleKey, Person>;
  foreigner = await addPerson(other, "ADMIN");
  const team = ROLE_KEYS.filter((role) => role !== "ADMIN" && role !== "PROJECT_MANAGER").map((role) => people[role].id);
  project = await company.addProject("BIN", people.PROJECT_MANAGER.id, team);
  apiProjectId = (await company.addProject("API", people.PROJECT_MANAGER.id, team)).id;
  foreignProject = await other.addProject("BIN", foreigner.id, []);
}, 120_000);

beforeEach(async () => {
  removeFile.mockReset().mockResolvedValue(undefined);
  await setPolicy(30);
});

afterAll(async () => {
  await prisma.fileDeletion.deleteMany({ where: { storageKey: { startsWith: company.organizationId } } });
  await company.remove();
  await other.remove();
  await prisma.$disconnect();
});

function callAs(person: Person, method: Method, path: string, body?: object) {
  const pending = request(app)[method](`/api/v1${path}`).set("Cookie", person.cookie);
  return body ? pending.send(body) : pending;
}
const call = (role: RoleKey, method: Method, path: string, body?: object) => callAs(people[role], method, path, body);
const statusOf = async (role: RoleKey, method: Method, path: string, body?: object) => (await call(role, method, path, body)).status;

async function read<Schema extends z.ZodType>(schema: Schema, pending: request.Test): Promise<z.output<Schema>> {
  const response = await pending;
  expect(response.status, response.text).toBeLessThan(300);
  return schema.parse((response.body as { data: unknown }).data);
}

const setPolicy = (trashRetentionDays: number) =>
  prisma.organization.update({ where: { id: company.organizationId }, data: { trashRetentionDays } });
const exists = async (id: string) => (await prisma.task.count({ where: { id } })) === 1;
const cleanUp = () => cleanUpTrash(company.organizationId);
const listTrash = () => read(deletedTaskPageSchema, call("ADMIN", "get", "/tasks/trash?pageSize=100"));

async function addDeleted(daysAgo: number, home = project): Promise<string> {
  const { id } = await home.addTask({ isDeleted: true });
  await prisma.task.update({ where: { id }, data: { deletedAt: new Date(Date.now() - daysAgo * 86_400_000) } });
  return id;
}

/** A row without a real file behind it. */
async function addFile(taskId: string, name: string): Promise<string> {
  const storageKey = `${company.organizationId}/${taskId}/${name}`;
  await prisma.attachment.create({
    data: { taskId, storageKey, fileName: `${name}.txt`, mimeType: "text/plain", sizeBytes: 1, uploadedById: people.DEVELOPER.id },
  });
  return storageKey;
}

describe("trash list", () => {
  it("shows when each task expires under the current policy", async () => {
    const id = await addDeleted(10);
    const find = async () => (await listTrash()).items.find((task) => task.id === id);
    const task = await find();
    expect(task).toMatchObject({ daysLeft: 20, project: { id: project.id }, deletedBy: { id: people.PROJECT_MANAGER.id } });
    expect(Date.parse(task?.expiresAt ?? "") - Date.parse(task?.deletedAt ?? "")).toBe(30 * 86_400_000);

    await setPolicy(15);
    expect(await find()).toMatchObject({ daysLeft: 5 });
    expect((await listTrash()).retentionDays).toBe(15);
  });

  it("never shows another company's tasks", async () => {
    const foreignId = await addDeleted(1, foreignProject);
    expect((await listTrash()).items.map((task) => task.id)).not.toContain(foreignId);
  });
});

describe("restore", () => {
  it("brings back people, subtasks, comments, files and history", async () => {
    const { id } = await read(
      taskDetailsSchema,
      call("PROJECT_MANAGER", "post", "/tasks", {
        projectId: apiProjectId,
        title: "Come back whole",
        assigneeId: people.DEVELOPER.id,
        reviewerId: people.TESTER.id,
        collaboratorIds: [people.TEAM_LEAD.id],
        dueDate: "2026-11-01",
      }),
    );
    await call("PROJECT_MANAGER", "post", `/tasks/${id}/subtasks`, { title: "Part", ownerId: people.DEVELOPER.id });
    await call("DEVELOPER", "post", `/tasks/${id}/comments`, { body: "Remember this", mentionIds: [] });
    await addFile(id, "kept");
    const count = { subtasks: true, comments: true, attachments: true, collaborators: true, statusHistory: true, deadlineChanges: true, activities: true, notifications: true };
    const facts = () => prisma.task.findUniqueOrThrow({ where: { id }, select: { assigneeId: true, reviewerId: true, dueDate: true, status: true, _count: { select: count } } });
    const before = await facts();

    expect(await statusOf("PROJECT_MANAGER", "delete", `/tasks/${id}`)).toBe(200);
    expect(await prisma.task.findUniqueOrThrow({ where: { id } })).toMatchObject({ deletedAt: expect.any(Date) as Date, deletedById: people.PROJECT_MANAGER.id });
    for (const role of ["TEAM_LEAD", "DEVELOPER", "TESTER", "VIEWER"] as const) {
      expect(await statusOf(role, "post", `/tasks/${id}/restore`)).toBe(403);
    }
    expect((await callAs(foreigner, "post", `/tasks/${id}/restore`)).status).toBe(404);

    expect(await statusOf("PROJECT_MANAGER", "post", `/tasks/${id}/restore`)).toBe(200);
    const { _count, ...rest } = await facts();
    expect(rest).toEqual({ assigneeId: before.assigneeId, reviewerId: before.reviewerId, dueDate: before.dueDate, status: before.status });
    // Deleting and restoring are the only additions to its history.
    expect(_count).toEqual({ ...before._count, activities: before._count.activities + 2 });
    expect(removeFile).not.toHaveBeenCalled();
  });

  it("does not bring back links to a feature or a person that went away meanwhile", async () => {
    const leaver = await company.addUser("DEVELOPER", "leaver");
    await call("PROJECT_MANAGER", "post", `/projects/${apiProjectId}/members`, { userId: leaver.id });
    const feature = await prisma.feature.create({
      data: { projectId: apiProjectId, name: "Short-lived", description: "", createdById: people.PROJECT_MANAGER.id, updatedById: people.PROJECT_MANAGER.id },
    });
    const { id } = await read(
      taskDetailsSchema,
      call("PROJECT_MANAGER", "post", "/tasks", { projectId: apiProjectId, title: "Loose ends", assigneeId: leaver.id, featureId: feature.id }),
    );
    expect(await statusOf("PROJECT_MANAGER", "delete", `/tasks/${id}`)).toBe(200);
    expect(await statusOf("PROJECT_MANAGER", "delete", `/projects/${apiProjectId}/features/${feature.id}`)).toBe(200);
    expect(await statusOf("PROJECT_MANAGER", "delete", `/projects/${apiProjectId}/members/${leaver.id}`)).toBeLessThan(300);
    const task = await read(taskDetailsSchema, call("PROJECT_MANAGER", "post", `/tasks/${id}/restore`));
    expect(task).toMatchObject({ assignee: null, feature: null, status: "BACKLOG" });
  });

  it("still works after expiry, until the clean-up has run", async () => {
    const id = await addDeleted(40);
    expect((await listTrash()).items.find((task) => task.id === id)?.daysLeft).toBe(0);
    expect(await statusOf("PROJECT_MANAGER", "post", `/tasks/${id}/restore`)).toBe(200);
    await cleanUp();
    expect(await exists(id)).toBe(true);
  });
});

describe("permanent deletion", () => {
  it("needs its own permission, the trash and the typed word", async () => {
    const id = await addDeleted(1);
    const path = `/tasks/${id}/purge`;
    for (const role of ["PROJECT_MANAGER", "TEAM_LEAD", "DEVELOPER", "TESTER", "VIEWER"] as const) {
      expect(await statusOf(role, "post", path, CONFIRMED)).toBe(403);
    }
    expect((await callAs(foreigner, "post", path, CONFIRMED)).status).toBe(404);
    for (const body of [undefined, {}, { confirmation: "delete" }]) expect(await statusOf("ADMIN", "post", path, body)).toBe(400);
    expect(await statusOf("ADMIN", "post", `/tasks/${missing}/purge`, CONFIRMED)).toBe(404);
    // A live task has to go through the trash first.
    const live = await project.addTask();
    expect(await statusOf("ADMIN", "post", `/tasks/${live.id}/purge`, CONFIRMED)).toBe(404);
    expect([await exists(id), await exists(live.id)]).toEqual([true, true]);
  });

  it("removes the task with everything of its own, and nothing else", async () => {
    const id = await addDeleted(1);
    const neighbour = (await project.addTask()).id;
    const [first, second, kept] = [await addFile(id, "a"), await addFile(id, "b"), await addFile(neighbour, "c")];
    const by = { createdById: people.DEVELOPER.id, updatedById: people.DEVELOPER.id };
    await prisma.subtask.create({ data: { taskId: id, projectId: project.id, title: "Part", position: 0, ...by } });
    await prisma.comment.create({ data: { taskId: id, authorId: people.DEVELOPER.id, body: "Gone" } });

    expect(await statusOf("ADMIN", "post", `/tasks/${id}/purge`, CONFIRMED)).toBe(200);
    expect(await exists(id)).toBe(false);
    const where = { where: { taskId: id } };
    expect(await Promise.all([prisma.subtask.count(where), prisma.comment.count(where), prisma.attachment.count(where), prisma.activity.count(where)])).toEqual([0, 0, 0, 0]);
    expect(removeFile.mock.calls.flat().sort()).toEqual([first, second]);
    expect(await prisma.attachment.count({ where: { storageKey: kept } })).toBe(1);
    expect(await exists(neighbour)).toBe(true);
    expect(await statusOf("ADMIN", "post", `/tasks/${id}/restore`)).toBe(404);
  });

  it("keeps a record of who deleted what", async () => {
    const id = await addDeleted(1);
    const { number } = await prisma.task.findUniqueOrThrow({ where: { id }, select: { number: true } });
    await call("ADMIN", "post", `/tasks/${id}/purge`, CONFIRMED);
    const event = await prisma.activity.findFirstOrThrow({ where: { projectId: project.id, action: "PURGED" }, orderBy: { createdAt: "desc" } });
    expect(event).toMatchObject({ actorId: people.ADMIN.id, taskId: null, detail: `BIN-${number} Test` });
    expect(event.previous).toMatch(/^Moved to the trash by project_manager on /);
    const feed = await read(projectActivityPageSchema, call("PROJECT_MANAGER", "get", `/projects/${project.id}/activity`));
    expect(feed.items[0]?.message).toBe(`permanently deleted “BIN-${number} Test”`);
  });

  it("undoes everything when one step fails", async () => {
    const id = await addDeleted(1);
    const key = await addFile(id, "rollback");
    // The event is the last step of the transaction.
    recordActivity.mockRejectedValueOnce(new Error("The event could not be saved"));
    expect(await statusOf("ADMIN", "post", `/tasks/${id}/purge`, CONFIRMED)).toBe(500);
    expect(recordActivity).toHaveBeenLastCalledWith(expect.anything(), expect.anything(), { projectId: project.id }, [expect.objectContaining({ action: "PURGED" })]);
    expect(await exists(id)).toBe(true);
    expect(await prisma.fileDeletion.count({ where: { storageKey: key } })).toBe(0);
    expect(removeFile).not.toHaveBeenCalled();
  });
});

describe("clean-up", () => {
  it("removes only expired tasks, under each company's own policy", async () => {
    const [recent, middle, old, foreign] = [await addDeleted(14), await addDeleted(20), await addDeleted(31), await addDeleted(20, foreignProject)];
    const live = (await project.addTask()).id;
    await cleanUp();
    expect(await Promise.all([recent, middle, old, live].map(exists))).toEqual([true, true, false, true]);
    const event = await prisma.activity.findFirstOrThrow({ where: { projectId: project.id, action: "PURGED" }, orderBy: { createdAt: "desc" } });
    // Null means that the system did it.
    expect(event.actorId).toBeNull();

    await setPolicy(15);
    await cleanUp();
    await cleanUpTrash(other.organizationId);
    expect(await Promise.all([recent, middle, foreign].map(exists))).toEqual([true, false, true]);
  });

  it("can run twice at once without removing or recording anything twice", async () => {
    const id = await addDeleted(31);
    const before = await prisma.activity.count({ where: { projectId: project.id, action: "PURGED" } });
    const runs = await Promise.all([cleanUp(), cleanUp()]);
    expect(runs[0].tasks + runs[1].tasks).toBe(1);
    expect(await exists(id)).toBe(false);
    expect(await prisma.activity.count({ where: { projectId: project.id, action: "PURGED" } })).toBe(before + 1);
  });

  it("tries a file again when the storage was not available", async () => {
    const id = await addDeleted(31);
    const key = await addFile(id, "stubborn");
    const queued = () => prisma.fileDeletion.count({ where: { storageKey: key } });
    removeFile.mockRejectedValue(new Error("Storage is down"));
    await cleanUp();
    expect([await exists(id), await queued()]).toEqual([false, 1]);
    removeFile.mockResolvedValue(undefined);
    await cleanUp();
    expect(await queued()).toBe(0);
    expect(removeFile).toHaveBeenLastCalledWith(key);
  });

  it("keeps a file that an attachment still uses", async () => {
    const key = await addFile((await project.addTask()).id, "shared");
    await queueFileDeletions(prisma, [key]);
    expect(await removeQueuedFiles([key])).toBe(0);
    expect(removeFile).not.toHaveBeenCalled();
    expect(await prisma.fileDeletion.count({ where: { storageKey: key } })).toBe(0);
  });
});

describe("retention policy", () => {
  it("is read and changed only by an administrator", async () => {
    for (const role of ["PROJECT_MANAGER", "TEAM_LEAD", "DEVELOPER", "TESTER", "VIEWER"] as const) {
      expect(await statusOf(role, "get", "/settings/trash")).toBe(403);
      expect(await statusOf(role, "put", "/settings/trash", { retentionDays: 15 })).toBe(403);
    }
    for (const retentionDays of [0, 7, 31, "15"]) expect(await statusOf("ADMIN", "put", "/settings/trash", { retentionDays })).toBe(400);

    const before = await read(trashPolicySchema, call("ADMIN", "get", "/settings/trash"));
    await addDeleted(20);
    const policy = await read(trashPolicySchema, call("ADMIN", "put", "/settings/trash", { retentionDays: 15 }));
    expect(policy).toMatchObject({ retentionDays: 15, changedBy: { id: people.ADMIN.id } });
    const expired = (state: typeof policy, days: number) => state.options.find((option) => option.days === days)?.expiredTasks ?? 0;
    expect(expired(policy, 15)).toBe(expired(before, 15) + 1);

    const { trashRetentionDays } = await prisma.organization.findUniqueOrThrow({ where: { id: other.organizationId } });
    expect(trashRetentionDays).toBe(30);
  });

  it("is limited to 15 or 30 days by the database as well", async () => {
    await expect(setPolicy(7)).rejects.toThrow();
  });
});
