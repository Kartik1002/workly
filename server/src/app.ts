// Puts the Express application together: logging, security, routes and error handling.

import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";

import { env } from "./config/env.js";
import { errorHandler } from "./middlewares/error-handler.js";
import { notFound } from "./middlewares/not-found.js";
import { requestLogger } from "./middlewares/request-logger.js";
import { verifyOrigin } from "./middlewares/verify-origin.js";
import { apiRouter } from "./routes/index.js";

/** Builds the app without opening a port, so tests can use it directly. Order matters. */
export function createApp(): Express {
  const app = express();
  app.set("trust proxy", env.TRUST_PROXY_HOPS);

  app.use(requestLogger);
  app.use(helmet());
  // `credentials` lets the listed origins send the session cookie. It is never combined with "*".
  app.use(cors({ origin: env.CORS_ORIGINS, credentials: true, exposedHeaders: ["Content-Disposition"] }));
  app.use(verifyOrigin);
  app.use(express.json({ limit: "100kb" }));

  app.use("/api/v1", apiRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
