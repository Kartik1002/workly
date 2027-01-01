// How long sessions and sign-ins last, and how their cookies are protected.

import type { CookieOptions } from "express";

import { env } from "./env.js";

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** A session ends after this long, however active it is. */
export const SESSION_LIFETIME_MS = 7 * DAY_MS;
/** A session also ends after this long without a request. */
export const SESSION_IDLE_MS = DAY_MS;
/** `lastSeenAt` is written at most this often, to avoid a database write on every request. */
export const SESSION_TOUCH_INTERVAL_MS = 5 * MINUTE_MS;

const isProduction = env.NODE_ENV === "production";

/** Browsers accept a `__Host-` cookie only if it is Secure, has path "/" and belongs to this exact host. */
export const SESSION_COOKIE_NAME = isProduction ? "__Host-workly_session" : "workly_session";

export const SESSION_COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: "lax",
  path: "/",
};

/** Remembers a sign-in that continues at Google or GitHub. Lax, because the way back starts at their website. */
export const OAUTH_COOKIE_NAME = isProduction ? "__Host-workly_oauth" : "workly_oauth";
export const OAUTH_LIFETIME_MS = 10 * MINUTE_MS;

/** Short, because whoever reads the mail can use the link. */
export const PASSWORD_RESET_LIFETIME_MS = 60 * MINUTE_MS;
export const SIGN_UP_LIFETIME_MS = DAY_MS;
/** Someone who asks for a link again sooner gets no second message, so nobody's mailbox can be filled. */
export const LINK_EMAIL_PAUSE_MS = 2 * MINUTE_MS;

export const INVITATION_LIFETIME_MS = 7 * DAY_MS;
