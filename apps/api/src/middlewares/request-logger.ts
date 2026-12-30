import { randomUUID } from "node:crypto";

import { pinoHttp } from "pino-http";

import { logger } from "../utils/logger.js";

/** Logs each request and gives it an ID, which error responses repeat so they can be traced. */
export const requestLogger = pinoHttp({
  logger,
  serializers: {
    // The way back from Google or GitHub has a one-time code in its address. Codes do not belong in logs.
    req: (req: { url?: string; query?: unknown }) =>
      req.url?.includes("/auth/oauth/") ? { ...req, url: req.url.split("?")[0], query: undefined } : req,
  },
  genReqId: (_req, res) => {
    const requestId = randomUUID();
    res.setHeader("X-Request-Id", requestId);
    return requestId;
  },
});
