import { type ApiSuccessResponse, changePasswordInputSchema, type CurrentUser, loginInputSchema } from "@workly/shared";
import type { Request, Response } from "express";

import { SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS } from "../config/session.js";
import { getActor, getSessionToken } from "../middlewares/authenticate.js";
import * as authService from "../services/auth.service.js";
import { revokeSession } from "../services/session.service.js";
import { parseInput } from "../validators/parse-input.js";

export async function login(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  const input = parseInput(loginInputSchema, req.body);
  const previousToken = getSessionToken(req);
  const { userId, token, expiresAt } = await authService.login(input, req.headers["user-agent"]);

  // Always a new token, never the one the browser arrived with.
  if (previousToken) await revokeSession(previousToken);
  req.log.info({ userId }, "Signed in");
  res.cookie(SESSION_COOKIE_NAME, token, { ...SESSION_COOKIE_OPTIONS, expires: expiresAt });
  res.json({ data: null });
}

/** Works without a valid session, so an expired cookie can always be cleared. */
export async function logout(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  const token = getSessionToken(req);
  if (token) await revokeSession(token);
  res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS);
  res.json({ data: null });
}

export async function me(req: Request, res: Response<ApiSuccessResponse<CurrentUser>>): Promise<void> {
  res.json({ data: await authService.getCurrentUser(getActor(req)) });
}

export async function changePassword(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  const actor = getActor(req);
  await authService.changePassword(actor, parseInput(changePasswordInputSchema, req.body));
  req.log.info({ userId: actor.userId }, "Password changed");
  res.json({ data: null });
}
