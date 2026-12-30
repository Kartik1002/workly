import { randomUUID } from "node:crypto";

import { pinoHttp } from "pino-http";

import { logger } from "../utils/logger.js";

/** Logs each request and gives it an ID, which error responses repeat so they can be traced. */
export const requestLogger = pinoHttp({
  logger,
  genReqId: (_req, res) => {
    const requestId = randomUUID();
    res.setHeader("X-Request-Id", requestId);
    return requestId;
  },
});
