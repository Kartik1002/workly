// Tests what emails contain and which addresses never get one.

import { describe, expect, it } from "vitest";

import { NORTHBEAM, SMALL_COMPANY } from "../prisma/seed-data.js";
import { KAVERI } from "../prisma/seed-data-india.js";
import { canReceiveEmail } from "../src/config/email.js";
import { parseEnv } from "../src/config/env.js";
import { cleanHeader, renderEmail } from "../src/utils/email-content.js";
import { describeMailError } from "../src/utils/mail-error.js";

describe("email content", () => {
  it("has the same words and link as text and as HTML", () => {
    const { text, html } = renderEmail({ heading: "Hello", paragraphs: ["One"], action: { label: "Open", url: "https://app.test/a#b" }, footer: "Why" });
    for (const part of ["Hello", "One", "https://app.test/a#b", "Why"]) {
      expect(text).toContain(part);
      expect(html).toContain(part);
    }
  });

  it("never turns typed text into markup", () => {
    const { html } = renderEmail({ heading: "<script>x</script>", paragraphs: ['<img src=x onerror="y">'], footer: "a & b" });
    expect(html).not.toMatch(/<script|<img/);
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("a &amp; b");
  });
});

describe("addresses that never get email", () => {
  it.each(["ava@northbeam.com", "AVA@NORTHBEAM.COM", "a@kaveritechworks.com", "a@southgate.com", "a@x.example", "a@test.example", "a@localhost"])("blocks %s", (address) => {
    expect(canReceiveEmail(address)).toBe(false);
  });

  it("include every person of the sample data", () => {
    const addresses = JSON.stringify([NORTHBEAM, SMALL_COMPANY, KAVERI]).match(/[\w.+-]+@[\w.-]+/g) ?? [];
    expect(addresses.length).toBeGreaterThan(20);
    expect(addresses.filter(canReceiveEmail)).toEqual([]);
  });

  it.each(["a@gmail.com", "a@notnorthbeam.com", "a@northbeam.com.my"])("allows %s", (address) => {
    expect(canReceiveEmail(address)).toBe(true);
  });
});

describe("email settings", () => {
  const base = { CORS_ORIGINS: "http://localhost:3000", DATABASE_URL: "postgresql://a:b@localhost/c" };
  it("need a sender, and a password for a user", () => {
    expect(() => parseEnv({ ...base, SMTP_HOST: "mail.test" })).toThrow(/EMAIL_FROM/);
    expect(() => parseEnv({ ...base, SMTP_HOST: "mail.test", EMAIL_FROM: "a@b.test", SMTP_USER: "a" })).toThrow(/SMTP_PASSWORD/);
    expect(() => parseEnv({ ...base, SMTP_HOST: "mail.test", EMAIL_FROM: "no address" })).toThrow(/EMAIL_FROM/);
    expect(parseEnv({ ...base, SMTP_HOST: "mail.test", SMTP_PORT: "", EMAIL_FROM: "Workly <a@b.test>" })).toMatchObject({ SMTP_PORT: 465, EMAIL_FROM: "Workly <a@b.test>" });
  });

  it("take the encryption from the port, and refuse what cannot work", () => {
    const read = (settings: object) => parseEnv({ ...base, SMTP_HOST: "mail.test", EMAIL_FROM: "a@b.test", ...settings }).SMTP_SECURE;
    expect([read({}), read({ SMTP_PORT: "587" }), read({ SMTP_PORT: "2465" }), read({ SMTP_PORT: "465", SMTP_SECURE: "true" }), read({ SMTP_PORT: "1025", SMTP_SECURE: "false" })]).toEqual([true, false, true, true, false]);
    for (const settings of [{ SMTP_PORT: "465", SMTP_SECURE: "false" }, { SMTP_PORT: "587", SMTP_SECURE: "true" }, { SMTP_SECURE: "yes" }]) {
      expect(() => read(settings)).toThrow(/SMTP_SECURE/);
    }
  });

  it("need an encrypted web address in production", () => {
    const production = { ...base, NODE_ENV: "production", SMTP_HOST: "mail.test", EMAIL_FROM: "a@b.test" };
    expect(() => parseEnv({ ...production, CORS_ORIGINS: "http://app.test" })).toThrow(/WEB_ORIGIN/);
    expect(parseEnv({ ...production, CORS_ORIGINS: "https://app.test" }).WEB_ORIGIN).toBe("https://app.test");
  });
});

describe("subjects", () => {
  it("are one line of limited length, so nobody can add headers", () => {
    expect(cleanHeader("Hi\r\nBcc: all@x.test\u2028!")).toBe("Hi Bcc: all@x.test !");
    expect(cleanHeader("x".repeat(500))).toHaveLength(200);
  });
});

describe("mail errors", () => {
  it.each([
    [{ code: "EENVELOPE", responseCode: 550 }, true],
    [{ code: "EENVELOPE", responseCode: 451 }, false],
    [{ code: "EAUTH", responseCode: 535 }, false],
    [{ code: "ETIMEDOUT" }, false],
    [undefined, false],
  ])("%j is permanent: %s", (error, isPermanent) => {
    expect(describeMailError(error).isPermanent).toBe(isPermanent);
  });

  it("are stored without addresses, links and sign-in answers", () => {
    const { reason } = describeMailError({ code: "EMESSAGE", responseCode: 554, response: "554 <ann@mail.test> refused https://app.test/invite#secret" });
    expect(reason).toBe("EMESSAGE 554 554 <[address]> refused [link]");
    expect(describeMailError({ code: "EAUTH", responseCode: 535, response: "535 bad key re_123" }).reason).toBe("EAUTH 535");
  });
});
