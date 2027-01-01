// Tests the three ways email can be set up: a mail server, a terminal preview in development, and nothing in production.

import { afterEach, describe, expect, it, vi } from "vitest";

const sendMail = vi.hoisted(() => vi.fn());
vi.mock("nodemailer", () => ({ createTransport: () => ({ sendMail }) }));

const message = { to: "ann@mail.dev", subject: "Hello", heading: "Hello", paragraphs: ["One"], action: { label: "Open", url: "https://app.test/reset-password#secret" }, footer: "Why" };

/** The settings are read once, so each test loads the module again. */
async function load(settings: Record<string, string>) {
  vi.resetModules();
  sendMail.mockReset();
  for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value);
  return import("../src/services/email.service.js");
}
const SMTP = { SMTP_HOST: "smtp.resend.com", EMAIL_FROM: "Workly <no-reply@mail.dev>" };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("without a mail server", () => {
  it("development prints the message, says that nothing was sent, and does not call it sent", async () => {
    const print = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const { sendEmail } = await load({ NODE_ENV: "development", SMTP_HOST: "" });
    expect(await sendEmail(message)).toEqual({ outcome: "printed" });
    const printed = String(print.mock.calls[0]?.[0]);
    for (const part of ["NOTHING WAS SENT", "ann@mail.dev", "Subject: Hello", "#secret"]) expect(printed).toContain(part);
  });

  it("production sends and prints nothing, and refuses what needs email", async () => {
    const print = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const { sendEmail, isEmailAvailable, requireEmail } = await load({ NODE_ENV: "production", SMTP_HOST: "" });
    expect(isEmailAvailable).toBe(false);
    expect(await sendEmail(message)).toMatchObject({ outcome: "failed" });
    expect(() => requireEmail()).toThrow(/not set up/);
    expect(print).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });
});

describe("with a mail server", () => {
  it("sends text and HTML, and lets Resend recognise a repeated message", async () => {
    const { sendEmail } = await load(SMTP);
    expect(await sendEmail({ ...message, subject: "Hi\r\nBcc: x@y.dev", idempotencyKey: "one" })).toEqual({ outcome: "sent" });
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ from: SMTP.EMAIL_FROM, to: { name: "", address: "ann@mail.dev" }, subject: "Hi Bcc: x@y.dev", headers: { "Resend-Idempotency-Key": "one" } }),
    );
  });

  it("reports a failure instead of throwing", async () => {
    const { sendEmail } = await load(SMTP);
    sendMail.mockRejectedValue(Object.assign(new Error(), { code: "EENVELOPE", responseCode: 550 }));
    expect(await sendEmail(message)).toEqual({ outcome: "failed", reason: "EENVELOPE 550", isPermanent: true });
  });

  it("refuses sample accounts and anything that is not one address", async () => {
    const { sendEmail } = await load(SMTP);
    for (const to of ["ava.lindqvist@northbeam.com", "a@mail.dev, b@mail.dev", "a@mail.dev\r\nBcc: b@mail.dev", ""]) {
      expect(await sendEmail({ ...message, to })).toMatchObject({ outcome: "failed", isPermanent: true });
    }
    expect(sendMail).not.toHaveBeenCalled();
  });
});
