// The last step of every way to sign in: a new session and its cookie.

import type { Request, Response } from "express";

import { SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS } from "../config/session.js";
import { getSessionToken } from "../middlewares/authenticate.js";
import { createSession, deleteEndedSessions, revokeSession } from "../services/session.service.js";

/** The one place where a browser becomes signed in, whichever way the person proved who they are. */
export async function startSession(req: Request, res: Response, userId: string): Promise<void> {
  const previousToken = getSessionToken(req);
  await deleteEndedSessions(userId);
  // Always a new token, never the one the browser arrived with.
  const { token, expiresAt } = await createSession(userId, req.headers["user-agent"]);
  if (previousToken) await revokeSession(previousToken);
  res.cookie(SESSION_COOKIE_NAME, token, { ...SESSION_COOKIE_OPTIONS, expires: expiresAt });
}
