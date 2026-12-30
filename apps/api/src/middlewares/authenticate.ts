import { ERROR_CODES, type Permission } from "@workly/shared";
import { parseCookie } from "cookie";
import type { Request, RequestHandler } from "express";

import { SESSION_COOKIE_NAME } from "../config/session.js";
import { findActor } from "../services/session.service.js";
import type { Actor } from "../types/actor.js";
import { AppError } from "../utils/app-error.js";

function unauthenticated(): AppError {
  return new AppError(401, ERROR_CODES.UNAUTHENTICATED, "Sign in to continue.");
}

export function getSessionToken(req: Request): string | undefined {
  return parseCookie(req.headers.cookie ?? "")[SESSION_COOKIE_NAME];
}

/** Requires a valid session and attaches the person to the request. */
export const authenticate: RequestHandler = async (req, res, next) => {
  const token = getSessionToken(req);
  const actor = token ? await findActor(token) : null;
  if (!actor) throw unauthenticated();

  req.actor = actor;
  // Personal data must not stay in a browser or proxy cache after signing out.
  res.setHeader("Cache-Control", "no-store");
  next();
};

export function getActor(req: Request): Actor {
  if (!req.actor) throw unauthenticated();
  return req.actor;
}

/**
 * Refuses early if the role lacks a permission. This is only the first check: services also verify that the
 * person may reach the specific record.
 */
export function requirePermission(permission: Permission): RequestHandler {
  return (req, _res, next) => {
    if (!getActor(req).permissions.has(permission)) {
      throw new AppError(403, ERROR_CODES.FORBIDDEN, "You do not have permission to do this.");
    }
    next();
  };
}
