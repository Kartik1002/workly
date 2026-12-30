import {
  ATTACHMENT_MAX_BYTES,
  attachmentLinkSchema,
  attachmentSchema,
  commentPageSchema,
  commentSchema,
  projectActivityPageSchema,
  ROLE_KEYS,
  type RoleKey,
} from "@workly/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { prisma } from "../../src/database/prisma.js";
import { removeFile } from "../../src/services/storage.service.js";
import { app, createTestCompany, signIn } from "./test-company.js";

/** Uses the real storage bucket of the development branch, because signed links cannot be tested without one. */

type Company = Awaited<ReturnType<typeof createTestCompany>>;
type Project = Awaited<ReturnType<Company["addProject"]>>;
type Person = { id: string; email: string; cookie: string };
type Method = "get" | "post" | "patch" | "delete";

let company: Company;
let other: Company;
let people: Record<RoleKey, Person>;
/** In the company, but in no project. */
let outsider: Person;
let foreigner: Person;
let project: Project;
/** Assigned to the developer. */
let taskId: string;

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
  const team = ROLE_KEYS.filter((role) => role !== "ADMIN" && role !== "PROJECT_MANAGER").map((role) => people[role].id);
  project = await company.addProject("MAIN", people.PROJECT_MANAGER.id, team);
  taskId = (await project.addTask({ assigneeId: people.DEVELOPER.id })).id;
}, 90_000);
afterAll(async () => {
  const files = await prisma.attachment.findMany({
    where: { task: { project: { organizationId: company.organizationId } } },
    select: { storageKey: true },
  });
  await Promise.all(files.map((file) => removeFile(file.storageKey)));
  await company.remove();
  await other.remove();
  await prisma.$disconnect();
}, 60_000);

function callAs(person: Person, method: Method, path: string, body?: object) {
  const pending = request(app)[method](`/api/v1/tasks/${path}`).set("Cookie", person.cookie);
  return body ? pending.send(body) : pending;
}
const call = (role: RoleKey, method: Method, path: string, body?: object) => callAs(people[role], method, path, body);

async function read<Schema extends z.ZodType>(schema: Schema, pending: request.Test): Promise<z.output<Schema>> {
  const response = await pending;
  expect(response.status, response.text).toBeLessThan(300);
  return schema.parse((response.body as { data: unknown }).data);
}
const statusOf = async (pending: request.Test) => (await pending).status;

const comment = (role: RoleKey, body: string, mentionIds: string[] = [], id = taskId) =>
  read(commentSchema, call(role, "post", `${id}/comments`, { body, mentionIds }));

function upload(person: Person, fileName: string, data: Buffer | string, id = taskId, type = "application/octet-stream") {
  return request(app)
    .post(`/api/v1/tasks/${id}/attachments`)
    .query({ fileName })
    .set("Cookie", person.cookie)
    .set("Content-Type", type)
    .send(typeof data === "string" ? Buffer.from(data) : data);
}
const listFiles = (role: RoleKey, id = taskId) => read(z.array(attachmentSchema), call(role, "get", `${id}/attachments`));

/** Oldest first. */
const activityOf = async (id: string) =>
  (await read(projectActivityPageSchema, call("PROJECT_MANAGER", "get", `${id}/activity?pageSize=100`))).items.reverse();

describe("comments", () => {
  it("stores author, text and dates, and lists the newest first in pages", async () => {
    const { id } = await project.addTask();
    const first = await comment("DEVELOPER", "  First\nline  ", [], id);
    expect(first).toMatchObject({ body: "First\nline", author: { id: people.DEVELOPER.id }, canEdit: true, canDelete: true });
    expect(first.updatedAt).toBe(first.createdAt);
    await comment("TESTER", "Second", [], id);
    await comment("TEAM_LEAD", "Third", [], id);

    const page = await read(commentPageSchema, call("VIEWER", "get", `${id}/comments?pageSize=2`));
    expect(page.total).toBe(3);
    expect(page.items.map((item) => [item.body, item.canEdit, item.canDelete])).toEqual([["Third", false, false], ["Second", false, false]]);
    const next = await read(commentPageSchema, call("VIEWER", "get", `${id}/comments?pageSize=2&page=2`));
    expect(next.items.map((item) => item.id)).toEqual([first.id]);
  });

  it("lets only the author edit, and shows that it was edited", async () => {
    const { id, createdAt } = await comment("DEVELOPER", "Before");
    for (const role of ["ADMIN", "PROJECT_MANAGER", "TESTER", "VIEWER"] as const) {
      expect(await statusOf(call(role, "patch", `${taskId}/comments/${id}`, { body: "Forged" })), role).toBe(403);
    }
    const edited = await read(commentSchema, call("DEVELOPER", "patch", `${taskId}/comments/${id}`, { body: "After" }));
    expect(edited).toMatchObject({ body: "After", createdAt, author: { id: people.DEVELOPER.id } });
    expect(edited.updatedAt > createdAt).toBe(true);
  });

  it("lets the author and moderators delete, and records whose it was", async () => {
    const { id } = await project.addTask();
    const own = await comment("DEVELOPER", "Own", [], id);
    const moderated = await comment("DEVELOPER", "Secret text", [], id);
    for (const role of ["TEAM_LEAD", "TESTER", "VIEWER"] as const) {
      expect(await statusOf(call(role, "delete", `${id}/comments/${own.id}`)), role).toBe(403);
    }
    await call("DEVELOPER", "delete", `${id}/comments/${own.id}`).expect(200);
    await call("PROJECT_MANAGER", "delete", `${id}/comments/${moderated.id}`).expect(200);
    await call("PROJECT_MANAGER", "delete", `${id}/comments/${moderated.id}`).expect(404);
    expect(await prisma.comment.count({ where: { taskId: id } })).toBe(0);

    const events = await activityOf(id);
    expect(events.map((event) => event.message)).toEqual([
      "commented on the task",
      "commented on the task",
      "deleted their comment",
      "deleted a comment by developer",
    ]);
    expect(events.at(-1)?.actor?.id).toBe(people.PROJECT_MANAGER.id);
    expect(JSON.stringify(events)).not.toContain("Secret text");
  });

  it("finds a comment only through its own task", async () => {
    const { id } = await comment("DEVELOPER", "Here");
    const elsewhere = await project.addTask();
    await call("DEVELOPER", "patch", `${elsewhere.id}/comments/${id}`, { body: "Moved" }).expect(404);
    await call("DEVELOPER", "delete", `${elsewhere.id}/comments/${id}`).expect(404);
  });

  it("refuses invalid input and a forged author", async () => {
    for (const body of [{ body: "  " }, { body: "x".repeat(5001) }, {}, { body: "Hi", authorId: people.ADMIN.id }]) {
      await call("DEVELOPER", "post", `${taskId}/comments`, body).expect(400);
    }
  });
});

describe("mentions", () => {
  it("keeps only people whose name is in the text", async () => {
    const created = await comment("DEVELOPER", "@tester please check", [people.TESTER.id, people.TEAM_LEAD.id, people.TESTER.id]);
    expect(created.mentions).toEqual([{ id: people.TESTER.id, name: "tester" }]);
    const edited = await read(
      commentSchema,
      call("DEVELOPER", "patch", `${taskId}/comments/${created.id}`, { body: "@team_lead instead", mentionIds: [people.TESTER.id, people.TEAM_LEAD.id] }),
    );
    expect(edited.mentions.map((person) => person.id)).toEqual([people.TEAM_LEAD.id]);
  });

  it("refuses people outside the project, without saving the comment", async () => {
    const { id } = await project.addTask();
    for (const userId of [outsider.id, foreigner.id, missing]) {
      await call("DEVELOPER", "post", `${id}/comments`, { body: "@outsider hello", mentionIds: [userId] }).expect(400);
    }
    expect(await prisma.comment.count({ where: { taskId: id } })).toBe(0);
    expect(await activityOf(id)).toEqual([]);
  });

  it("lets an old comment be edited after a mentioned person left", async () => {
    const leaver = await company.addUser("DEVELOPER", "leaver");
    await prisma.projectMember.create({ data: { projectId: project.id, userId: leaver.id, organizationId: company.organizationId } });
    const { id } = await comment("DEVELOPER", "@leaver knows", [leaver.id]);
    await prisma.projectMember.update({
      where: { projectId_userId: { projectId: project.id, userId: leaver.id } },
      data: { leftAt: new Date(Date.now() + 60_000) },
    });
    const input = { body: "@leaver knew", mentionIds: [leaver.id] };
    const edited = await read(commentSchema, call("DEVELOPER", "patch", `${taskId}/comments/${id}`, input));
    expect(edited.mentions).toHaveLength(1);
    await call("DEVELOPER", "post", `${taskId}/comments`, input).expect(400);
  });
});

describe("attachments", () => {
  it("uploads, describes, downloads and deletes a file", async () => {
    const { id } = await project.addTask({ assigneeId: people.DEVELOPER.id });
    const name = "Übersicht, final.csv";
    const file = await read(attachmentSchema, upload(people.DEVELOPER, name, "a,b\n1,2\n", id));
    expect(file).toMatchObject({ fileName: name, mimeType: "text/csv", sizeBytes: 8, uploadedBy: { id: people.DEVELOPER.id }, canDelete: true });
    expect(await listFiles("VIEWER", id)).toMatchObject([{ id: file.id, canDelete: false }]);

    const link = await read(attachmentLinkSchema, call("VIEWER", "get", `${id}/attachments/${file.id}/link`));
    const download = await fetch(link.url);
    expect(download.status).toBe(200);
    expect(await download.text()).toBe("a,b\n1,2\n");
    expect(download.headers.get("content-disposition")).toContain("attachment");
    expect(download.headers.get("content-disposition")).toContain("%C3%9Cbersicht");
    expect(download.headers.get("content-type")).toContain("text/csv");

    // The bucket is private: the same address without its signature, or with a changed one, gives nothing.
    expect(new URL(link.url).searchParams.get("X-Amz-Expires")).toBe("60");
    expect((await fetch(link.url.split("?")[0] ?? "")).status).toBe(403);
    expect((await fetch(link.url.replace(/X-Amz-Signature=./, "X-Amz-Signature=z"))).status).toBe(403);

    await call("DEVELOPER", "delete", `${id}/attachments/${file.id}`).expect(200);
    expect(await listFiles("DEVELOPER", id)).toEqual([]);
    expect((await fetch(link.url)).status).toBe(404);
    await call("DEVELOPER", "get", `${id}/attachments/${file.id}/link`).expect(404);
    expect((await activityOf(id)).map((event) => event.message)).toEqual([`attached ${name}`, `removed the attachment ${name}`]);
  });

  it("never sends the storage key or stores the file in the database", async () => {
    const response = await upload(people.DEVELOPER, "note.txt", "hello").expect(201);
    expect(response.text).not.toContain(company.organizationId);
    const columns = await prisma.$queryRaw<{ data_type: string }[]>`
      SELECT data_type FROM information_schema.columns WHERE table_name = 'attachments'`;
    expect(columns.map((column) => column.data_type)).not.toContain("bytea");
  });

  it("refuses files by size, type and contents, whatever type the client states", async () => {
    const before = (await listFiles("DEVELOPER")).length;
    const program = Buffer.from("MZ\x90\x00", "latin1");
    expect(await statusOf(upload(people.DEVELOPER, "big.txt", Buffer.alloc(ATTACHMENT_MAX_BYTES + 1, "a")))).toBe(413);
    expect(await statusOf(upload(people.DEVELOPER, "photo.png", program))).toBe(400);
    expect(await statusOf(upload(people.DEVELOPER, "setup.exe", program))).toBe(400);
    expect(await statusOf(upload(people.DEVELOPER, "page.html", "<script>"))).toBe(400);
    expect(await statusOf(upload(people.DEVELOPER, "empty.txt", ""))).toBe(400);
    expect(await statusOf(upload(people.DEVELOPER, "../up.txt", "text"))).toBe(400);
    // Not sent as a file.
    expect(await statusOf(upload(people.DEVELOPER, "photo.png", program, taskId, "image/png"))).toBe(400);
    expect((await listFiles("DEVELOPER")).length).toBe(before);
  });

  it("lets only people who work on or manage the task upload", async () => {
    const statuses = [];
    for (const role of ROLE_KEYS) statuses.push([role, await statusOf(upload(people[role], "try.txt", "text"))]);
    expect(Object.fromEntries(statuses)).toEqual({
      ADMIN: 201,
      PROJECT_MANAGER: 201,
      TEAM_LEAD: 201,
      DEVELOPER: 201,
      TESTER: 403,
      VIEWER: 403,
    });
  });

  it("lets the uploader and task managers delete", async () => {
    const add = () => read(attachmentSchema, upload(people.DEVELOPER, "mine.txt", "text"));
    const [first, second] = [await add(), await add()];
    for (const role of ["TESTER", "VIEWER"] as const) {
      expect(await statusOf(call(role, "delete", `${taskId}/attachments/${first.id}`)), role).toBe(403);
    }
    const elsewhere = await project.addTask();
    await call("PROJECT_MANAGER", "delete", `${elsewhere.id}/attachments/${first.id}`).expect(404);
    await call("DEVELOPER", "delete", `${taskId}/attachments/${first.id}`).expect(200);
    await call("TEAM_LEAD", "delete", `${taskId}/attachments/${second.id}`).expect(200);
  });

  it("refuses uploads sent by another website", async () => {
    expect(await statusOf(upload(people.DEVELOPER, "a.txt", "text").set("Origin", "https://evil.example"))).toBe(403);
  });
});

describe("reach", () => {
  it("hides comments and files from everyone outside the project", async () => {
    const { id: commentId } = await comment("DEVELOPER", "Private");
    const { id: fileId } = await read(attachmentSchema, upload(people.DEVELOPER, "private.txt", "text"));
    for (const person of [outsider, foreigner]) {
      for (const [method, path, body] of [
        ["get", "comments"],
        ["post", "comments", { body: "Hi" }],
        ["patch", `comments/${commentId}`, { body: "Hi" }],
        ["delete", `comments/${commentId}`],
        ["get", "attachments"],
        ["get", `attachments/${fileId}/link`],
        ["delete", `attachments/${fileId}`],
      ] as const) {
        expect(await statusOf(callAs(person, method, `${taskId}/${path}`, body)), `${method} ${path}`).toBe(404);
      }
      expect(await statusOf(upload(person, "a.txt", "text"))).toBe(404);
    }
    await request(app).get(`/api/v1/tasks/${taskId}/attachments/${fileId}/link`).expect(401);
  }, 60_000);

  it("keeps them readable, but unchangeable, in an archived project", async () => {
    const manager = people.PROJECT_MANAGER.id;
    const archived = await company.addProject("OLD", manager, [people.DEVELOPER.id]);
    const { id } = await archived.addTask({ assigneeId: people.DEVELOPER.id });
    const { id: commentId } = await comment("DEVELOPER", "Old", [], id);
    const { id: fileId } = await read(attachmentSchema, upload(people.DEVELOPER, "old.txt", "text", id));
    await prisma.project.update({ where: { id: archived.id }, data: { archivedAt: new Date(), archivedById: manager } });

    const page = await read(commentPageSchema, call("DEVELOPER", "get", `${id}/comments`));
    expect(page.items).toMatchObject([{ canEdit: false, canDelete: false }]);
    expect(await listFiles("DEVELOPER", id)).toMatchObject([{ canDelete: false }]);
    await call("DEVELOPER", "get", `${id}/attachments/${fileId}/link`).expect(200);
    await call("DEVELOPER", "post", `${id}/comments`, { body: "New" }).expect(409);
    await call("DEVELOPER", "delete", `${id}/comments/${commentId}`).expect(409);
    await call("DEVELOPER", "delete", `${id}/attachments/${fileId}`).expect(409);
    expect(await statusOf(upload(people.DEVELOPER, "new.txt", "text", id))).toBe(409);
  });
});

describe("activity", () => {
  it("records every important event with actor, task, old and new value, in order", async () => {
    const manager = (method: Method, path: string, body?: object) => call("PROJECT_MANAGER", method, path, body);
    // A project of its own: the helper that adds tasks directly does not count up the project's next task number.
    const story = await company.addProject("STORY", people.PROJECT_MANAGER.id, [people.DEVELOPER.id, people.TESTER.id, people.TEAM_LEAD.id]);
    const created = await manager("post", "", { projectId: story.id, title: "Story", assigneeId: people.DEVELOPER.id, dueDate: "2026-08-01" }).expect(201);
    const { id } = (created.body as { data: { id: string } }).data;
    await manager("patch", id, { assigneeId: people.TESTER.id, collaboratorIds: [people.TEAM_LEAD.id], priority: "HIGH", dueDate: "2026-08-10" }).expect(200);
    await manager("patch", id, { status: "COMPLETED" }).expect(200);
    await manager("patch", id, { status: "IN_PROGRESS" }).expect(200);
    await comment("TESTER", "Done?", [], id);
    await upload(people.TESTER, "proof.txt", "text", id).expect(201);

    const events = await activityOf(id);
    expect(events.map(({ message, change }) => [message, change])).toEqual([
      ["created the task", null],
      ["assigned the task to developer", null],
      ["assigned the task to tester", { from: "developer", to: "tester" }],
      ["added team_lead as a collaborator", null],
      ["moved the due date to Aug 10, 2026", { from: "Aug 1, 2026", to: "Aug 10, 2026" }],
      ["changed the priority to High", { from: "Medium", to: "High" }],
      ["completed the task", { from: "Assigned", to: "Completed" }],
      ["reopened the task", { from: "Completed", to: "In Progress" }],
      ["commented on the task", null],
      ["attached proof.txt", null],
    ]);
    expect(events.every((event) => event.task?.id === id)).toBe(true);
    expect(events.at(-1)?.actor?.id).toBe(people.TESTER.id);
  });

  it("has no endpoint that accepts an event", async () => {
    const event = { action: "COMPLETED", message: "completed the task" };
    for (const method of ["post", "patch", "delete"] as const) await call("ADMIN", method, `${taskId}/activity`, event).expect(404);
    await call("PROJECT_MANAGER", "patch", taskId, { activity: event }).expect(400);
  });
});
