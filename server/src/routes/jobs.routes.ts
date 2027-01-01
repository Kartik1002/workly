// Routes under /jobs, for hosts that run no process all the time. No session, but a secret that only the scheduler knows.

import { Router } from "express";

import * as jobsController from "../controllers/jobs.controller.js";
import { verifyJobSecret } from "../middlewares/verify-job-secret.js";

export const jobsRouter = Router();

jobsRouter.use(verifyJobSecret);
// GET, because that is what schedulers send.
jobsRouter.get("/reminders", jobsController.runReminders);
jobsRouter.get("/trash", jobsController.runTrashCleanUp);
