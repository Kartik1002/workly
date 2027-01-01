// Tests what emails contain and which addresses never get one.

import { describe, expect, it } from "vitest";

import { canReceiveEmail } from "../src/config/email.js";
import { parseEnv } from "../src/config/env.js";
import { renderEmail } from "../src/utils/email-content.js";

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
});
