// Limits how often an address or person may call sensitive routes. Counted in memory, for each process.

import { ERROR_CODES } from "@workly/shared";
import type { Request } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";

import { AppError } from "../utils/app-error.js";
import { getActor } from "./authenticate.js";

const WINDOW_MS = 15 * 60_000;

/** Counts are kept in memory, so each API process has its own. Several processes would need a shared store. */
function limitRequests(limit: number, keyGenerator: (req: Request) => string, { onlyFailures = false } = {}) {
  return rateLimit({
    windowMs: WINDOW_MS,
    limit,
    keyGenerator,
    skipSuccessfulRequests: onlyFailures,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: () => {
      throw new AppError(429, ERROR_CODES.TOO_MANY_REQUESTS, "Too many attempts. Try again in 15 minutes.");
    },
  });
}

const limitFailures = (limit: number, keyGenerator: (req: Request) => string) =>
  limitRequests(limit, keyGenerator, { onlyFailures: true });

const ipOf = (req: Request): string => ipKeyGenerator(req.ip ?? "unknown");

function emailOf(req: Request): string {
  const body: unknown = req.body;
  const email = typeof body === "object" && body !== null && "email" in body ? body.email : undefined;
  return typeof email === "string" ? email.trim().toLowerCase().slice(0, 254) : "";
}

/**
 * Stops one address from flooding the API. About 22 requests a second, because a whole office can share an address and every
 * open page asks for changes every 10 seconds.
 */
export const limitAllRequests = limitRequests(20_000, ipOf);
/** One address trying many accounts. Generous, because an office can share an address. */
export const limitLoginsByIp = limitFailures(50, ipOf);
/** One address guessing one account. Includes the address, so a stranger cannot lock the owner out. */
export const limitLoginsByAccount = limitFailures(10, (req) => `${ipOf(req)}:${emailOf(req)}`);
export const limitPasswordChanges = limitFailures(10, (req) => getActor(req).userId);
/** Generous, because an office can share an address. Counts every attempt, since each callback calls the provider. */
export const limitOAuthStarts = limitRequests(200, ipOf);
export const limitInvitationTokens = limitFailures(20, ipOf);
/** Tokens in links from emails. */
export const limitLinkTokens = limitFailures(20, ipOf);
/** Counts every request, because each one can send a message and the answer never says whether it did. */
export const limitEmailRequests = limitRequests(20, ipOf);
/** An export reads thousands of rows at once. */
export const limitExports = limitRequests(30, (req) => getActor(req).userId);
/** Each upload is held in memory while it is checked, and storage costs money. */
export const limitUploads = limitRequests(100, (req) => getActor(req).userId);
