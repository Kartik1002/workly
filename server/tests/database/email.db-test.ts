// Tests which messages leave the API, and what happens when the mail server is down.

import "./mailbox.js";

import { createdInvitationSchema, currentUserSchema } from "@workly/shared";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { prisma } from "../../src/database/prisma.js";
import { deliverNotificationEmails } from "../../src/services/notification-emails.service.js";
import { backgroundWorkDone } from "../../src/utils/background.js";
import { mailbox, sentTo, tokenIn } from "./mailbox.js";
import { app, createTestCompany, signIn } from "./test-company.js";

let company: Awaited<ReturnType<typeof createTestCompany>>;
let manager: { id: string; cookie: string };
let admin: string;
let developer: { id: string; email: string };
let projectId: string;

/** Test addresses are blocked on purpose, so these people get one that could receive mail. Nothing is really sent. */
async function addReachable(role: "DEVELOPER", name: string) {
  const { id } = await company.addUser(role, name);
  const email = `${id}@workly-tests.dev`;
  await prisma.user.update({ where: { id }, data: { email } });
  return { id, email };
}

const assign = async (assigneeId: string, title = "Build it") => {
  await request(app).post("/api/v1/tasks").set("Cookie", manager.cookie).send({ projectId, title, assigneeId }).expect(201);
  await backgroundWorkDone();
};
const notification = (recipientId: string) => prisma.notification.findFirstOrThrow({ where: { recipientId }, orderBy: { createdAt: "desc" } });

beforeAll(async () => {
  company = await createTestCompany();
  const user = await company.addUser("PROJECT_MANAGER");
  manager = { id: user.id, cookie: await signIn(user.email) };
  admin = await signIn((await company.addUser("ADMIN")).email);
  developer = await addReachable("DEVELOPER", "dev");
  projectId = (await company.addProject("MAIL", manager.id, [developer.id])).id;
}, 60_000);
afterAll(async () => {
  await company.remove();
  await prisma.$disconnect();
});
beforeEach(() => {
  mailbox.sent.length = 0;
  mailbox.isBroken = false;
});

describe("notifications by email", () => {
  it("are sent once, after the change was saved", async () => {
    await assign(developer.id, "Write <b>docs</b>");
    const [email, ...others] = sentTo(developer.email);
    expect(others).toEqual([]);
    expect(email?.subject).toBe("project_manager assigned you a task");
    expect(email?.text).toContain("Write <b>docs</b>");
    expect(email?.text).toContain("/tasks/");
    expect(await deliverNotificationEmails(company.organizationId)).toBe(0);
  });

  it("are not sent to people who turned them off, and come back with the setting", async () => {
    const cookie = await signIn(developer.email);
    const set = async (emailNotifications: boolean) => {
      const response = await request(app).patch("/api/v1/auth/me").set("Cookie", cookie).send({ emailNotifications }).expect(200);
      expect(currentUserSchema.parse((response.body as { data: unknown }).data).emailNotifications).toBe(emailNotifications);
    };
    await set(false);
    await assign(developer.id);
    expect(mailbox.sent).toEqual([]);
    await set(true);
    await assign(developer.id);
    expect(sentTo(developer.email)).toHaveLength(1);
    await request(app).patch("/api/v1/auth/me").set("Cookie", cookie).send({ roleId: company.roleIds.ADMIN }).expect(400);
  });

  it("never reach sample or test addresses", async () => {
    const sample = await company.addUser("DEVELOPER", "sample");
    await prisma.projectMember.create({ data: { projectId, userId: sample.id, organizationId: company.organizationId } });
    await assign(sample.id);
    expect(await prisma.notification.count({ where: { recipientId: sample.id, emailDue: false } })).toBe(1);
    expect(mailbox.sent).toEqual([]);
  });

  it("do not stop a change when the mail server is down, and are combined when it is back", async () => {
    mailbox.isBroken = true;
    await assign(developer.id, "First");
    await assign(developer.id, "Second");
    expect(await notification(developer.id)).toMatchObject({ emailDue: true, emailAttempts: 1 });

    mailbox.isBroken = false;
    // Just taken, so another server leaves them alone for five minutes.
    expect(await deliverNotificationEmails(company.organizationId)).toBe(0);
    await prisma.notification.updateMany({ where: { recipientId: developer.id, emailDue: true }, data: { emailClaimedAt: new Date(Date.now() - 6 * 60_000) } });
    expect(await deliverNotificationEmails(company.organizationId)).toBe(1);
    const [email] = sentTo(developer.email);
    expect(email?.subject).toBe("You have 2 new notifications");
    expect(email?.text).toMatch(/First[\s\S]*Second/);
  });

  it("are given up after five failures", async () => {
    mailbox.isBroken = true;
    await assign(developer.id);
    const { id } = await notification(developer.id);
    await prisma.notification.update({ where: { id }, data: { emailAttempts: 4, emailClaimedAt: null } });
    await deliverNotificationEmails(company.organizationId);
    expect(await prisma.notification.findUniqueOrThrow({ where: { id } })).toMatchObject({ emailDue: false, emailAttempts: 5, readAt: null });
  });

  it("are sent by only one of two servers", async () => {
    await assign(developer.id);
    mailbox.sent.length = 0;
    await prisma.notification.updateMany({ where: { recipientId: developer.id }, data: { emailDue: true, emailClaimedAt: null, emailAttempts: 0 } });
    await Promise.all([deliverNotificationEmails(company.organizationId), deliverNotificationEmails(company.organizationId)]);
    const total = await prisma.notification.count({ where: { recipientId: developer.id } });
    expect(mailbox.sent).toHaveLength(1);
    expect(mailbox.sent[0]?.subject).toBe(`You have ${total} new notifications`);
  });
});

describe("invitations by email", () => {
  const invite = async (email: string) => {
    const input = { name: "New Person", email, jobTitle: "Developer", roleId: company.roleIds.DEVELOPER };
    const response = await request(app).post("/api/v1/invitations").set("Cookie", admin).send(input).expect(201);
    return createdInvitationSchema.parse((response.body as { data: unknown }).data);
  };

  it("contain a link that works", async () => {
    const email = `invited-${company.organizationId}@workly-tests.dev`;
    expect((await invite(email)).emailSent).toBe(true);
    const token = tokenIn(sentTo(email)[0]);
    await request(app).post("/api/v1/auth/invitation/preview").send({ token }).expect(200);
  });

  it("say so when nothing was sent, and still give the link", async () => {
    mailbox.isBroken = true;
    const broken = await invite(`broken-${company.organizationId}@workly-tests.dev`);
    expect(broken.emailSent).toBe(false);
    expect(broken.link).toContain("/invite#");
    mailbox.isBroken = false;
    expect((await invite(`x-${company.organizationId}@test.example`)).emailSent).toBe(false);
  });
});

it("tells the web app whether email works", async () => {
  const response = await request(app).get("/api/v1/auth/options").expect(200);
  expect(response.body).toEqual({ data: { canSendEmail: true, canSignUp: true } });
});
