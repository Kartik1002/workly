// Tests how a Google sign-in token is checked.

import { describe, expect, it } from "vitest";

import { readGoogleIdentity } from "../src/services/oauth-providers.service.js";
import { pkceChallenge } from "../src/utils/tokens.js";

const claims = {
  iss: "https://accounts.google.com",
  aud: "client",
  exp: Math.floor(Date.now() / 1000) + 60,
  nonce: "nonce",
  sub: "1234",
  email: "Person@Gmail.com",
  email_verified: true,
};
const read = (changes: object) => {
  const payload = Buffer.from(JSON.stringify({ ...claims, ...changes })).toString("base64url");
  return readGoogleIdentity(`header.${payload}.signature`, "client", "nonce");
};

describe("Google ID tokens", () => {
  it("reads the permanent ID and the email", () => {
    expect(read({})).toEqual({ accountId: "1234", emails: ["person@gmail.com"], isAuthoritative: true });
  });

  it.each([
    ["another issuer", { iss: "https://evil.example" }],
    ["another application", { aud: "other" }],
    ["another sign-in", { nonce: "other" }],
    ["no nonce", { nonce: undefined }],
    ["the past", { exp: 1 }],
    ["nobody", { sub: "" }],
  ])("refuses a token from %s", (_name, changes) => {
    expect(() => read(changes)).toThrow();
  });

  it.each([{ email_verified: false }, { email_verified: "false" }, { email_verified: undefined }, { email: undefined }])(
    "does not use an unverified or missing email: %o",
    (changes) => {
      expect(read(changes)).toMatchObject({ emails: [], isAuthoritative: false });
    },
  );

  it("trusts Google about its own mailboxes only", () => {
    expect(read({ email: "a@company.example" }).isAuthoritative).toBe(false);
    expect(read({ email: "a@company.example", hd: "company.example" }).isAuthoritative).toBe(true);
    expect(read({ email: "a@notgmail.com" }).isAuthoritative).toBe(false);
  });
});

it("derives the PKCE challenge as RFC 7636 describes", () => {
  // The example in appendix B of the standard.
  expect(pkceChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
});
