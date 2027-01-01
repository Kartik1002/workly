// Tests joining through an invitation: the role it gives, and every way in which a link stops working.

import { randomUUID } from "node:crypto";

import { createdInvitationSchema, currentUserSchema, type RoleKey } from "@workly/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { prisma } from "../../src/database/prisma.js";
import { app, createTestCompany, PASSWORD, signIn } from "./test-company.js";

let company: Awaited<ReturnType<typeof createTestCompany>>;
let admin: { id: string; cookie: string };
let email: string;

beforeAll(async () => {
  company = await createTestCompany();
  const user = await company.addUser("ADMIN");
  admin = { id: user.id, cookie: await signIn(user.email) };
}, 60_000);
afterAll(async () => {
  await company.remove();
  await prisma.$disconnect();
});

async function invite(role: RoleKey = "TESTER", address = `${randomUUID()}@test.example`) {
  email = address;
  const input = { name: "New Person", email, jobTitle: "Test", roleId: company.roleIds[role] };
  const response = await request(app).post("/api/v1/invitations").set("Cookie", admin.cookie).send(input).expect(201);
  const { invitation, link } = createdInvitationSchema.parse((response.body as { data: unknown }).data);
  expect(link.startsWith("http://localhost:3000/invite#")).toBe(true);
  return { id: invitation.id, token: new URL(link).hash.slice(1) };
}
const preview = (token: string) => request(app).post("/api/v1/auth/invitation/preview").send({ token });
const accept = (token: string) => request(app).post("/api/v1/auth/invitation/accept").send({ token, password: PASSWORD });

describe("joining", () => {
  it("gives the invited role in the inviting company, and signs in", async () => {
    const { token } = await invite("TESTER");
    const shown = await preview(token).expect(200);
    expect((shown.body as { data: unknown }).data).toMatchObject({ email, role: "TESTER" });
    const joined = await accept(token).expect(201);
    const cookie = joined.get("Set-Cookie")?.[0]?.split(";")[0] ?? "";
    const me = await request(app).get("/api/v1/auth/me").set("Cookie", cookie).expect(200);
    const user = currentUserSchema.parse((me.body as { data: unknown }).data);
    expect([user.email, user.role.key, user.organization.id]).toEqual([email, "TESTER", company.organizationId]);
    expect(await prisma.user.findUniqueOrThrow({ where: { email } })).toMatchObject({ createdById: admin.id });
  });

  it("works once, even when it is accepted twice at the same moment", async () => {
    const { token } = await invite();
    const answers = await Promise.all([accept(token), accept(token)]);
    expect(answers.map(({ status }) => status).sort()).toEqual([201, 404]);
    await signIn(email);
  });
});

describe("a link stops working", () => {
  it("when it expired or was replaced", async () => {
    const old = await invite();
    await prisma.invitation.update({ where: { id: old.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await accept(old.token).expect(404);
    const current = await invite("TESTER", email);
    await preview(old.token).expect(404);
    await preview(current.token).expect(200);
  });

  it("when its sender is deactivated, or it is revoked", async () => {
    const { id, token } = await invite();
    const sender = await company.addUser("ADMIN", "sender");
    await prisma.invitation.update({ where: { id }, data: { invitedById: sender.id } });
    await prisma.user.update({ where: { id: sender.id }, data: { deactivatedAt: new Date() } });
    await accept(token).expect(404);

    await prisma.invitation.update({ where: { id }, data: { invitedById: admin.id } });
    const revoke = () => request(app).delete(`/api/v1/invitations/${id}`).set("Cookie", admin.cookie);
    await revoke().expect(200);
    await revoke().expect(404);
    await accept(token).expect(404);
  });
});

describe("inviting", () => {
  it("stores only a hash of the token", async () => {
    const { id, token } = await invite();
    expect(JSON.stringify(await prisma.invitation.findUnique({ where: { id } }))).not.toContain(token);
  });

  it("is refused for an email that has an account already", async () => {
    const user = await company.addUser("DEVELOPER", "existing");
    const body = { name: "Copy", email: user.email.toUpperCase(), jobTitle: "Copy", roleId: company.roleIds.VIEWER };
    await request(app).post("/api/v1/invitations").set("Cookie", admin.cookie).send(body).expect(409);
  });

  it("is only for people who manage users, in their own company", async () => {
    const { id } = await invite();
    const body = { name: "Friend", email: "friend@test.example", jobTitle: "Friend", roleId: company.roleIds.ADMIN };
    await request(app).post("/api/v1/invitations").send(body).expect(401);
    const developer = await signIn((await company.addUser("DEVELOPER", "curious")).email);
    await request(app).post("/api/v1/invitations").set("Cookie", developer).send(body).expect(403);
    await request(app).get("/api/v1/invitations").set("Cookie", developer).expect(403);
    await request(app).delete(`/api/v1/invitations/${id}`).set("Cookie", developer).expect(403);

    const other = await createTestCompany();
    try {
      const outsider = await signIn((await other.addUser("ADMIN")).email);
      const list = await request(app).get("/api/v1/invitations").set("Cookie", outsider).expect(200);
      expect(list.body).toEqual({ data: [] });
      await request(app).delete(`/api/v1/invitations/${id}`).set("Cookie", outsider).expect(404);
    } finally {
      await other.remove();
    }
  });
});
