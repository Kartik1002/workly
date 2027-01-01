// Runs the scheduled jobs when the host's scheduler asks. Both are safe to repeat.

import type { Request, Response } from "express";

import { sendDeadlineReminders } from "../services/reminders.service.js";
import { cleanUpTrash } from "../services/trash.service.js";

export async function runReminders(req: Request, res: Response): Promise<void> {
  const result = { reminders: await sendDeadlineReminders() };
  req.log.info({ job: "reminders", result }, "Job finished");
  res.json({ data: result });
}

export async function runTrashCleanUp(req: Request, res: Response): Promise<void> {
  const result = await cleanUpTrash();
  req.log.info({ job: "trash", result }, "Job finished");
  res.json({ data: result });
}
