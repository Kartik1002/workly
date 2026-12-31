// Protection against cross-site request forgery (CSRF).

import { ERROR_CODES } from "@workly/shared";
import type { RequestHandler } from "express";

import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Stops cross-site request forgery: another website using a visitor's cookie to change data. Browsers state
 * the origin of such requests and pages cannot fake it. CORS alone is not enough, because it hides the
 * response but some requests still run. Clients that are not browsers send no Origin and carry no victim's cookie.
 */
export const verifyOrigin: RequestHandler = (req, _res, next) => {
  const { origin } = req.headers;
  if (!SAFE_METHODS.has(req.method) && origin !== undefined && !env.CORS_ORIGINS.includes(origin)) {
    throw new AppError(403, ERROR_CODES.FORBIDDEN, "Requests from this website are not allowed.");
  }
  next();
};
