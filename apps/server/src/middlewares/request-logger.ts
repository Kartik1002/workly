// One log line per request, without secrets or what people typed.

import { randomUUID } from "node:crypto";

import { pinoHttp } from "pino-http";

import { logger } from "../utils/logger.js";

/**
 * What follows "?" stays out of the logs: the one-time code from Google or GitHub, the names of uploaded files, and what
 * people search for. The path is enough to find a problem.
 */
export function withoutQuery<Logged extends { url?: string; query?: unknown }>(req: Logged): Logged {
  return { ...req, url: req.url?.split("?")[0], query: undefined };
}

/** Logs each request and gives it an ID, which error responses repeat so they can be traced. */
export const requestLogger = pinoHttp({
  logger,
  serializers: {
    req: withoutQuery,
  },
  genReqId: (_req, res) => {
    const requestId = randomUUID();
    res.setHeader("X-Request-Id", requestId);
    return requestId;
  },
});
