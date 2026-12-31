// Tests the session cookie with production settings.

import { expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.NODE_ENV = "production";
});

import { SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS } from "../src/config/session.js";

it("uses a Secure, HttpOnly, host-only cookie in production", () => {
  expect(SESSION_COOKIE_NAME).toMatch(/^__Host-/);
  expect(SESSION_COOKIE_OPTIONS).toEqual({ httpOnly: true, secure: true, sameSite: "lax", path: "/" });
});
