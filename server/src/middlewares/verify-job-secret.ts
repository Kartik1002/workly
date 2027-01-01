// Lets only the host's scheduler start jobs.

import { createHash, timingSafeEqual } from "node:crypto";

import { ERROR_CODES } from "@workly/shared";
import type { RequestHandler } from "express";

import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";

// Hashes have the same length, which the comparison needs. It takes equally long for every wrong value.
const hash = (value: string): Buffer => createHash("sha256").update(value).digest();

/** The scheduler sends `Authorization: Bearer <CRON_SECRET>`. Without the variable, nobody may start a job this way. */
export const verifyJobSecret: RequestHandler = (req, _res, next) => {
  const isScheduler = env.CRON_SECRET !== undefined && timingSafeEqual(hash(req.headers.authorization ?? ""), hash(`Bearer ${env.CRON_SECRET}`));
  if (!isScheduler) throw new AppError(401, ERROR_CODES.UNAUTHENTICATED, "Only the scheduler may start jobs.");
  next();
};
