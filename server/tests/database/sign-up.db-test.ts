// Tests registering a company: who gets which message, and what the link creates.

import "./mailbox.js";

import { randomUUID } from "node:crypto";

import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { prisma } from "../../src/database/prisma.js";
import { backgroundWorkDone } from "../../src/utils/background.js";
import { mailbox, sentTo, tokenIn } from "./mailbox.js";
import { app, createTestCompany, PASSWORD, signIn } from "./test-company.js";

let company: Awaited<ReturnType<typeof createTestCompany>>;
let email: string;
const created: string[] = [];

beforeAll(async () => {
  company = await createTestCompany();
}, 60_000);
afterAll(async () => {
  await company.remove();
  await prisma.companySignUp.deleteMany({ where: { email: { endsWith: "@workly-tests.dev" } } });
  for (const id of created) {
    await prisma.$transaction([
      prisma.user.deleteMany({ where: { organizationId: id } }),
      prisma.role.deleteMany({ where: { organizationId: id } }),
      prisma.organization.delete({ where: { id } }),
    ]);
  }
  await prisma.$disconnect();
});
beforeEach(() => {
  mailbox.sent.length = 0;
  mailbox.isBroken = false;
  email = `${randomUUID()}@workly-tests.dev`;
});

const ask = async (address = email) => {
  const response = await request(app).post("/api/v1/auth/sign-up/request").send({ email: address });
  await backgroundWorkDone();
  return response;
};
const complete = (token: string, input = {}) =>
  request(app).post("/api/v1/auth/sign-up/complete").send({ token, companyName: "New company", timeZone: "Asia/Kolkata", name: "Nina New", password: PASSWORD, ...input });

describe("registering a company", () => {
  it("creates a separate company and signs its administrator in", async () => {
    await ask(email.toUpperCase());
    const token = tokenIn(sentTo(email)[0]);
    const preview = await request(app).post("/api/v1/auth/sign-up/preview").send({ token }).expect(200);
    expect(preview.body).toEqual({ data: { email } });

    await complete(token, { companyName: " " }).expect(400);
    await complete(token, { role: "ADMIN" }).expect(400);
    await complete(token, { timeZone: "Mars/Base" }).expect(400);
    const permissionsBefore = await prisma.permission.count();
    const answers = await Promise.all([complete(token), complete(token)]);
    expect(answers.map(({ status }) => status).sort()).toEqual([201, 404]);
    expect(await prisma.permission.count()).toBe(permissionsBefore);

    const cookie = answers.find(({ status }) => status === 201)?.get("Set-Cookie")?.[0]?.split(";")[0] ?? "";
    const me = await request(app).get("/api/v1/auth/me").set("Cookie", cookie).expect(200);
    const { organization, role, permissions } = (me.body as { data: { organization: { id: string; name: string; timeZone: string }; role: { key: string }; permissions: string[] } }).data;
    created.push(organization.id);
    expect([organization.name, organization.timeZone, role.key]).toEqual(["New company", "Asia/Kolkata", "ADMIN"]);
    expect(permissions).toContain("organization:manage");
    await signIn(email);

    const projects = await request(app).get("/api/v1/projects").set("Cookie", cookie).expect(200);
    expect(projects.body).toMatchObject({ data: { total: 0 } });
    const people = await request(app).get("/api/v1/users").set("Cookie", cookie).expect(200);
    expect(people.body).toMatchObject({ data: { total: 1 } });
  });

  it("answers the same for an address with an account, which gets no link", async () => {
    const { id } = await company.addUser("DEVELOPER", `s${Date.now()}`);
    await prisma.user.update({ where: { id }, data: { email } });
    expect((await ask()).body).toEqual({ data: null });
    expect(sentTo(email)[0]?.subject).toContain("already have");
    expect(sentTo(email)[0]?.text).not.toContain("confirm#");
    await ask();
    expect(mailbox.sent).toHaveLength(1);
  });

  it("sends again when the first message failed, but not twice in a row", async () => {
    mailbox.isBroken = true;
    await ask();
    mailbox.isBroken = false;
    await ask();
    await ask();
    expect(mailbox.sent).toHaveLength(1);
  });

  it("cannot skip the confirmation", async () => {
    await request(app).post("/api/v1/auth/sign-up").send({ email, companyName: "New company", timeZone: "UTC", name: "Nina New", password: PASSWORD }).expect(403);
    expect(await prisma.user.count({ where: { email } })).toBe(0);
  });

  it("refuses expired links, and addresses that joined elsewhere meanwhile", async () => {
    await ask();
    const token = tokenIn(sentTo(email)[0]);
    const { id } = await company.addUser("DEVELOPER", `j${Date.now()}`);
    await prisma.user.update({ where: { id }, data: { email } });
    await complete(token).expect(409);
    await prisma.companySignUp.update({ where: { email }, data: { expiresAt: new Date() } });
    await complete(token).expect(404);
    await request(app).post("/api/v1/auth/sign-up/preview").send({ token }).expect(404);
  });
});
