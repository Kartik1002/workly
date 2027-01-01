// Tests "forgot password": who gets a link, and what the link can do.

import "./mailbox.js";

import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { prisma } from "../../src/database/prisma.js";
import { backgroundWorkDone } from "../../src/utils/background.js";
import { mailbox, sentTo, tokenIn } from "./mailbox.js";
import { app, createTestCompany, PASSWORD, signIn } from "./test-company.js";

const NEW_PASSWORD = "a completely new password";

let company: Awaited<ReturnType<typeof createTestCompany>>;
let person: { id: string; email: string };

beforeAll(async () => {
  company = await createTestCompany();
}, 60_000);
afterAll(async () => {
  await company.remove();
  await prisma.$disconnect();
});
beforeEach(async () => {
  mailbox.sent.length = 0;
  mailbox.isBroken = false;
  const { id } = await company.addUser("DEVELOPER", `p${Date.now()}`);
  person = { id, email: `${id}@workly-tests.dev` };
  await prisma.user.update({ where: { id }, data: { email: person.email } });
});

const ask = async (email: string) => {
  const response = await request(app).post("/api/v1/auth/password-reset/request").send({ email });
  await backgroundWorkDone();
  return response;
};
const complete = (token: string, password = NEW_PASSWORD) => request(app).post("/api/v1/auth/password-reset/complete").send({ token, password });
const getToken = async () => {
  await ask(person.email);
  return tokenIn(sentTo(person.email).at(-1));
};

describe("asking for a link", () => {
  it("answers the same for everyone, and sends only to people with an active account", async () => {
    const inactive = `off-${person.id}@workly-tests.dev`;
    const { id } = await company.addUser("DEVELOPER", `off${Date.now()}`);
    await prisma.user.update({ where: { id }, data: { email: inactive, deactivatedAt: new Date() } });
    const answers = [];
    for (const email of [person.email.toUpperCase(), "nobody@workly-tests.dev", inactive]) {
      const response = await ask(email);
      answers.push([response.status, response.body]);
    }
    expect(answers).toEqual(Array(3).fill([200, { data: null }]));
    expect(mailbox.sent.map((email) => email.to.address)).toEqual([person.email]);
  });

  it("does not fill a mailbox, but lets people try again when nothing was sent", async () => {
    mailbox.isBroken = true;
    await ask(person.email);
    mailbox.isBroken = false;
    await ask(person.email);
    await ask(person.email);
    expect(mailbox.sent).toHaveLength(1);
  });

  it("stores only a hash of the token", async () => {
    const token = await getToken();
    expect(JSON.stringify(await prisma.passwordReset.findUnique({ where: { userId: person.id } }))).not.toContain(token);
  });
});

describe("using the link", () => {
  it("changes the password once and signs out every device", async () => {
    const cookie = await signIn(person.email);
    const token = await getToken();
    await complete(token, "short").expect(400);
    await complete(token).expect(200);
    await request(app).get("/api/v1/auth/me").set("Cookie", cookie).expect(401);
    await request(app).post("/api/v1/auth/login").send({ email: person.email, password: PASSWORD }).expect(401);
    await signIn(person.email, NEW_PASSWORD);
    await complete(token, "yet another password").expect(404);
  });

  it("works for only one of two requests at the same moment", async () => {
    const token = await getToken();
    const answers = await Promise.all([complete(token), complete(token, "the other new password")]);
    expect(answers.map((answer) => answer.status).sort()).toEqual([200, 404]);
  });

  it("is refused when it is old, made up, replaced, or the account changed", async () => {
    await complete("x".repeat(43)).expect(404);

    const first = await getToken();
    await prisma.passwordReset.update({ where: { userId: person.id }, data: { createdAt: new Date(0) } });
    const second = await getToken();
    await complete(first).expect(404);

    await prisma.passwordReset.update({ where: { userId: person.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await complete(second).expect(404);

    await prisma.passwordReset.update({ where: { userId: person.id }, data: { createdAt: new Date(0) } });
    const third = await getToken();
    await prisma.user.update({ where: { id: person.id }, data: { deactivatedAt: new Date() } });
    await complete(third).expect(404);
  });

  it("stops working when an administrator changes the email or the person their password", async () => {
    const admin = await signIn((await company.addUser("ADMIN", `a${Date.now()}`)).email);
    const token = await getToken();
    await request(app).patch(`/api/v1/users/${person.id}`).set("Cookie", admin).send({ email: `new-${person.email}` }).expect(200);
    await complete(token).expect(404);

    person.email = `new-${person.email}`;
    const again = await getToken();
    const cookie = await signIn(person.email);
    await request(app).post("/api/v1/auth/change-password").set("Cookie", cookie).send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD }).expect(200);
    await complete(again).expect(404);
  });
});
