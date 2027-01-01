// Signing in and out, the current person, and changing a password.

import {
  type ApiSuccessResponse,
  type AuthOptions,
  changePasswordInputSchema,
  type CurrentUser,
  loginInputSchema,
  updateCurrentUserInputSchema,
} from "@workly/shared";
import type { Request, Response } from "express";

import { SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS } from "../config/session.js";
import { getActor, getSessionToken } from "../middlewares/authenticate.js";
import * as authService from "../services/auth.service.js";
import { isEmailAvailable } from "../services/email.service.js";
import { revokeSession } from "../services/session.service.js";
import { startSession } from "../utils/sign-in.js";
import { parseInput } from "../validators/parse-input.js";

export async function login(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  const input = parseInput(loginInputSchema, req.body);
  const userId = await authService.checkCredentials(input);
  await startSession(req, res, userId);
  req.log.info({ userId, method: "password" }, "Signed in");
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

export async function updateMe(req: Request, res: Response<ApiSuccessResponse<CurrentUser>>): Promise<void> {
  const input = parseInput(updateCurrentUserInputSchema, req.body);
  res.json({ data: await authService.updateCurrentUser(getActor(req), input) });
}

export function options(_req: Request, res: Response<ApiSuccessResponse<AuthOptions>>): void {
  res.json({ data: { canSendEmail: isEmailAvailable } });
}

export async function changePassword(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  const actor = getActor(req);
  await authService.changePassword(actor, parseInput(changePasswordInputSchema, req.body));
  req.log.info({ userId: actor.userId }, "Password changed");
  res.json({ data: null });
}
