// Tests that an installation can close registration, and what happens without a mail server.

import request from "supertest";
import { expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.COMPANY_SIGN_UP = "off";
  process.env.SMTP_HOST = "";
});
vi.mock("../src/database/prisma.js", () => ({ prisma: {} }));

import { createApp } from "../src/app.js";

const app = createApp();
const post = (path: string, body: object) => request(app).post(`/api/v1/auth/${path}`).send(body);

it("refuses every step of a registration when it is closed", async () => {
  const token = "x".repeat(43);
  await post("sign-up", { email: "a@b.test", companyName: "Company", timeZone: "UTC", name: "Name", password: "long enough password" }).expect(403);
  await post("sign-up/request", { email: "a@b.test" }).expect(403);
  await post("sign-up/preview", { token }).expect(403);
  await post("sign-up/complete", { token, companyName: "Company", timeZone: "UTC", name: "Name", password: "long enough password" }).expect(403);
});

it("says so when there is no email", async () => {
  const response = await post("password-reset/request", { email: "a@b.test" }).expect(503);
  expect(response.body).toMatchObject({ error: { code: "EMAIL_UNAVAILABLE" } });
  const options = await request(app).get("/api/v1/auth/options").expect(200);
  expect(options.body).toEqual({ data: { canSendEmail: false, canSignUp: false } });
});
