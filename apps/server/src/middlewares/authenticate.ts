// Finds out who is asking, from the session cookie, and refuses requests without the needed permission.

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

function forbidden(): AppError {
  return new AppError(403, ERROR_CODES.FORBIDDEN, "You do not have permission to do this.");
}

/**
 * Refuses early if the role has none of these permissions. This is only the first check: services also verify
 * that the person may reach the specific record.
 */
export function requirePermission(...anyOf: [Permission, ...Permission[]]): RequestHandler {
  return (req, _res, next) => {
    const { permissions } = getActor(req);
    if (!anyOf.some((permission) => permissions.has(permission))) throw forbidden();
    next();
  };
}

/** For `/users/:userId/...`: everyone may do this with their own record, whatever their role. */
export function requirePermissionOrSelf(permission: Permission): RequestHandler {
  return (req, _res, next) => {
    const { userId, permissions } = getActor(req);
    if (req.params.userId !== userId && !permissions.has(permission)) throw forbidden();
    next();
  };
}
