// Keeps the shared demo companies usable. Their passwords are public, so visitors may work on tasks there and change nothing else.

import { ERROR_CODES } from "@workly/shared";
import type { RequestHandler } from "express";

import { AppError } from "../utils/app-error.js";
import { getActor } from "./authenticate.js";

const ID = "[\\w-]+";

/**
 * What a visitor may change. A list of what is allowed, so a new route is closed until someone adds it here. Left out is
 * everything about accounts, roles, settings and projects, what cannot be undone, and uploads from strangers.
 */
const ALLOWED: [method: string, path: string][] = [
  ["POST", "/tasks"],
  ["PATCH", `/tasks/${ID}`],
  // Moves it to the trash, where the clean-up leaves it alone. Limited in demo-limits.service.ts, like comments.
  ["DELETE", `/tasks/${ID}`],
  ["POST", `/tasks/${ID}/restore`],
  ["POST", `/tasks/${ID}/subtasks`],
  ["PATCH", `/tasks/${ID}/subtasks/${ID}`],
  ["POST", `/tasks/${ID}/blockers`],
  ["DELETE", `/tasks/${ID}/blockers/${ID}`],
  ["POST", `/tasks/${ID}/time`],
  ["POST", `/tasks/${ID}/comments`],
  ["DELETE", `/tasks/${ID}/comments/${ID}`],
  ["POST", "/notifications/read-all"],
  ["PATCH", `/notifications/${ID}`],
];

export function isAllowedInDemo(method: string, path: string): boolean {
  if (method === "GET" || method === "HEAD") return true;
  return ALLOWED.some(([allowed, pattern]) => allowed === method && new RegExp(`^${pattern}$`).test(path));
}

/** Place it after `authenticate`. The path is the one below /api/v1. */
export const protectDemo: RequestHandler = (req, _res, next) => {
  const path = `${req.baseUrl}${req.path}`.replace(/^\/api\/v1/, "");
  if (getActor(req).isDemo && !isAllowedInDemo(req.method, path)) {
    throw new AppError(403, ERROR_CODES.FORBIDDEN, "This is switched off in the shared demo. Register your own company to try it.");
  }
  next();
};
