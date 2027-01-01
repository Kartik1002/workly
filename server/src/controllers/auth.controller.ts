// Signing in and out, the current person, and changing a password.

import {
  type ApiSuccessResponse,
  type AuthOptions,
  changePasswordInputSchema,
  completeSignUpInputSchema,
  type CurrentUser,
  loginInputSchema,
  linkTokenSchema,
  registerCompanyInputSchema,
  requestPasswordResetInputSchema,
  requestSignUpInputSchema,
  resetPasswordInputSchema,
  updateCurrentUserInputSchema,
} from "@workly/shared";
import type { Request, Response } from "express";
import { z } from "zod";

import { SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS } from "../config/session.js";
import { getActor, getSessionToken } from "../middlewares/authenticate.js";
import * as authService from "../services/auth.service.js";
import { isEmailAvailable } from "../services/email.service.js";
import * as passwordResetService from "../services/password-reset.service.js";
import { revokeSession } from "../services/session.service.js";
import * as signUpService from "../services/sign-up.service.js";
import { startSession } from "../utils/sign-in.js";
import { parseInput } from "../validators/parse-input.js";

export async function login(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  const input = parseInput(loginInputSchema, req.body);
  const userId = await authService.checkCredentials(input);
  await startSession(req, res, userId);
  req.log.info({ userId, method: "password" }, "Signed in");
  res.json({ data: null });
}

/** The same answer for every address, at the same speed, so that nobody can find out who has an account. */
export function requestPasswordReset(req: Request, res: Response<ApiSuccessResponse<null>>): void {
  const { email } = parseInput(requestPasswordResetInputSchema, req.body);
  passwordResetService.requestPasswordReset(email);
  res.json({ data: null });
}

/** The person signs in afterwards with the new password, which also proves that they typed what they meant. */
export async function resetPassword(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  const userId = await passwordResetService.resetPassword(parseInput(resetPasswordInputSchema, req.body));
  req.log.info({ userId }, "Password reset");
  res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS);
  res.json({ data: null });
}

/** The same answer for every address, also for those that have an account. */
export function requestSignUp(req: Request, res: Response<ApiSuccessResponse<null>>): void {
  const { email } = parseInput(requestSignUpInputSchema, req.body);
  signUpService.requestSignUp(email);
  res.json({ data: null });
}

export async function previewSignUp(req: Request, res: Response<ApiSuccessResponse<{ email: string }>>): Promise<void> {
  const { token } = parseInput(z.strictObject({ token: linkTokenSchema }), req.body);
  res.json({ data: await signUpService.previewSignUp(token) });
}

export async function completeSignUp(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  const userId = await signUpService.completeSignUp(parseInput(completeSignUpInputSchema, req.body));
  await startSession(req, res, userId);
  req.log.info({ userId, method: "sign-up" }, "Company registered");
  res.status(201).json({ data: null });
}

export async function registerCompany(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  const userId = await signUpService.registerCompany(parseInput(registerCompanyInputSchema, req.body));
  await startSession(req, res, userId);
  req.log.info({ userId, method: "sign-up" }, "Company registered");
  res.status(201).json({ data: null });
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
  res.json({ data: { canSendEmail: isEmailAvailable, canSignUp: signUpService.canSignUp } });
}

export async function changePassword(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  const actor = getActor(req);
  await authService.changePassword(actor, parseInput(changePasswordInputSchema, req.body));
  req.log.info({ userId: actor.userId }, "Password changed");
  res.json({ data: null });
}
