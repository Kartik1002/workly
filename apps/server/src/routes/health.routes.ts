// Routes under /health. Public, and without a rate limit.

import { Router } from "express";

import * as healthController from "../controllers/health.controller.js";

export const healthRouter = Router();

healthRouter.get("/", healthController.health);
healthRouter.get("/ready", healthController.readiness);
