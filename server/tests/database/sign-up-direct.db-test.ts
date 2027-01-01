// Tests registering a company in one step, which is how it works without a mail server.

import { randomUUID } from "node:crypto";

import { currentUserSchema } from "@workly/shared";
import request from "supertest";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.SMTP_HOST = "";
  process.env.COMPANY_SIGN_UP = "on";
});

import { prisma } from "../../src/database/prisma.js";
import { app, createTestCompany, PASSWORD, signIn } from "./test-company.js";

const email = `${randomUUID()}@test.example`;
const register = (input = {}) =>
  request(app).post("/api/v1/auth/sign-up").send({ email, companyName: "Direct company", timeZone: "Asia/Kolkata", name: "Nina New", password: PASSWORD, ...input });
let company: Awaited<ReturnType<typeof createTestCompany>>;

beforeAll(async () => {
  company = await createTestCompany();
}, 60_000);
afterAll(async () => {
  await company.remove();
  const user = await prisma.user.findUnique({ where: { email }, select: { organizationId: true } });
  if (user) {
    const where = { organizationId: user.organizationId };
    await prisma.$transaction([prisma.user.deleteMany({ where }), prisma.role.deleteMany({ where }), prisma.organization.delete({ where: { id: user.organizationId } })]);
  }
  await prisma.$disconnect();
});

it("says that registering is possible without email", async () => {
  expect((await request(app).get("/api/v1/auth/options").expect(200)).body).toEqual({ data: { canSendEmail: false, canSignUp: true } });
});

it("creates one company, signs its administrator in, and refuses the address afterwards", async () => {
  await register({ companyName: " " }).expect(400);
  await register({ password: "short" }).expect(400);
  await register({ role: "ADMIN" }).expect(400);

  const answers = await Promise.all([register({ email: email.toUpperCase() }), register()]);
  expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);
  const cookie = answers.find(({ status }) => status === 201)?.get("Set-Cookie")?.[0]?.split(";")[0] ?? "";
  const me = await request(app).get("/api/v1/auth/me").set("Cookie", cookie).expect(200);
  const user = currentUserSchema.parse((me.body as { data: unknown }).data);
  expect([user.email, user.role.key, user.organization.name, user.organization.timeZone]).toEqual([email, "ADMIN", "Direct company", "Asia/Kolkata"]);
  await signIn(email);
  await register().expect(409);
});

it("refuses the address of someone in another company, and shows none of its data to the new one", async () => {
  const { email: taken } = await company.addUser("DEVELOPER");
  await register({ email: taken }).expect(409);
  const cookie = await signIn(email);
  const people = await request(app).get("/api/v1/users").set("Cookie", cookie).expect(200);
  expect(people.body).toMatchObject({ data: { total: 1 } });
});
