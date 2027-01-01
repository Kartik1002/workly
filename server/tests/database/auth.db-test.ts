// Tests signing in, sessions and passwords against the database.

import { createHash } from "node:crypto";

import { currentUserSchema } from "@workly/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { SESSION_COOKIE_NAME } from "../../src/config/session.js";
import { prisma } from "../../src/database/prisma.js";
import { app, createTestCompany, PASSWORD, signIn } from "./test-company.js";

let company: Awaited<ReturnType<typeof createTestCompany>>;
let user: { id: string; email: string };

beforeAll(async () => {
  company = await createTestCompany();
  user = await company.addUser("DEVELOPER", "session");
});
afterAll(async () => {
  await company.remove();
  await prisma.$disconnect();
});

const me = (cookie?: string) => request(app).get("/api/v1/auth/me").set("Cookie", cookie ?? "");
const login = (body: object) => request(app).post("/api/v1/auth/login").send(body);
const hashOf = (cookie: string) =>
  createHash("sha256").update(cookie.slice(SESSION_COOKIE_NAME.length + 1)).digest("hex");

describe("signing in", () => {
  it("sets an HttpOnly cookie and stores only a hash of the token", async () => {
    const response = await login({ email: ` ${user.email.toUpperCase()} `, password: PASSWORD }).expect(200);
    const header = response.get("Set-Cookie")?.[0] ?? "";
    expect(header).toContain("HttpOnly");
    expect(header).toContain("SameSite=Lax");

    const cookie = header.split(";")[0] ?? "";
    const sessions = await prisma.session.findMany({ where: { userId: user.id } });
    expect(sessions.map((session) => session.tokenHash)).toContain(hashOf(cookie));
    expect(JSON.stringify(sessions)).not.toContain(cookie.split("=")[1]);
  });

  it("answers the same for a wrong password, an unknown email and a deactivated account", async () => {
    const inactive = await company.addUser("DEVELOPER", "inactive");
    await prisma.user.update({ where: { id: inactive.id }, data: { deactivatedAt: new Date() } });

    const errors = [];
    for (const input of [
      { email: user.email, password: "wrong password" },
      { email: "nobody@test.example", password: PASSWORD },
      { email: inactive.email, password: PASSWORD },
    ]) {
      const response = await login(input).expect(401);
      expect(response.get("Set-Cookie")).toBeUndefined();
      const { code, message } = (response.body as { error: { code: string; message: string } }).error;
      errors.push(`${code} ${message}`);
    }
    expect(new Set(errors).size).toBe(1);
    expect(errors[0]).toContain("INVALID_CREDENTIALS");
  });

  it("replaces the session the browser arrived with", async () => {
    const first = await signIn(user.email);
    await request(app).post("/api/v1/auth/login").set("Cookie", first).send({ email: user.email, password: PASSWORD }).expect(200);
    await me(first).expect(401);
  });

  it("rejects invalid input and blocks repeated guessing", async () => {
    await login({ email: "not-an-email", password: "" }).expect(400);
    const email = "guessed@test.example";
    for (let attempt = 0; attempt < 10; attempt++) await login({ email, password: "guess" }).expect(401);
    const blocked = await login({ email, password: "guess" }).expect(429);
    expect((blocked.body as { error: { code: string } }).error.code).toBe("TOO_MANY_REQUESTS");
    // The owner of another account at the same address can still sign in.
    await signIn(user.email);
  });

  it("refuses requests sent by another website", async () => {
    const response = await login({ email: user.email, password: PASSWORD }).set("Origin", "https://evil.example");
    expect(response.status).toBe(403);
  });
});

describe("sessions", () => {
  it("returns the current user without the password hash", async () => {
    const response = await me(await signIn(user.email)).expect(200);
    const current = currentUserSchema.parse((response.body as { data: unknown }).data);
    expect(current).toMatchObject({ id: user.id, role: { key: "DEVELOPER" }, organization: { id: company.organizationId } });
    expect(response.text).not.toContain("argon2");
    expect(response.headers["cache-control"]).toBe("no-store");
  });

  it("returns 401 without a cookie or with a made-up one", async () => {
    await me().expect(401);
    await me(`${SESSION_COOKIE_NAME}=made-up`).expect(401);
  });

  it("ends on sign-out, even if the cookie was copied", async () => {
    const cookie = await signIn(user.email);
    const response = await request(app).post("/api/v1/auth/logout").set("Cookie", cookie).expect(200);
    expect(response.get("Set-Cookie")?.[0]).toMatch(/Expires=Thu, 01 Jan 1970/);
    await me(cookie).expect(401);
  });

  it("ends at the absolute limit and after being idle", async () => {
    const twoDaysAgo = new Date(Date.now() - 2 * 86_400_000);
    for (const data of [{ createdAt: twoDaysAgo, expiresAt: new Date(Date.now() - 1000) }, { lastSeenAt: twoDaysAgo }]) {
      const cookie = await signIn(user.email);
      await prisma.session.update({ where: { tokenHash: hashOf(cookie) }, data });
      await me(cookie).expect(401);
    }
  });

  it("ends as soon as the account is deactivated", async () => {
    const leaver = await company.addUser("DEVELOPER", "leaver");
    const cookie = await signIn(leaver.email);
    await prisma.user.update({ where: { id: leaver.id }, data: { deactivatedAt: new Date() } });
    await me(cookie).expect(401);
  });
});

describe("changing the password", () => {
  const change = (cookie: string, currentPassword: string, newPassword: string) =>
    request(app).post("/api/v1/auth/change-password").set("Cookie", cookie).send({ currentPassword, newPassword });

  it("needs the current password and an acceptable new one", async () => {
    const cookie = await signIn(user.email);
    await change(cookie, "wrong password", "another long password").expect(400);
    await change(cookie, PASSWORD, "short").expect(400);
    await change(cookie, PASSWORD, PASSWORD).expect(400);
  });

  it("signs out other devices and keeps this one", async () => {
    const { email } = await company.addUser("DEVELOPER", "changer");
    const thisDevice = await signIn(email);
    const otherDevice = await signIn(email);
    await change(thisDevice, PASSWORD, "another long password").expect(200);

    await me(thisDevice).expect(200);
    await me(otherDevice).expect(401);
    await login({ email, password: PASSWORD }).expect(401);
    await signIn(email, "another long password");
  });
});
