// Runs the scheduled jobs when the host's scheduler asks. Both are safe to repeat.

import type { Request, Response } from "express";

import { deliverNotificationEmails } from "../services/notification-emails.service.js";
import { sendDeadlineReminders } from "../services/reminders.service.js";
import { cleanUpTrash } from "../services/trash.service.js";

export async function runReminders(req: Request, res: Response): Promise<void> {
  const reminders = await sendDeadlineReminders();
  // Waited for, so that the scheduler's log tells the whole story. Also retries emails that failed during the day.
  const result = { reminders, emails: await deliverNotificationEmails() };
  req.log.info({ job: "reminders", result }, "Job finished");
  res.json({ data: result });
}

export async function runTrashCleanUp(req: Request, res: Response): Promise<void> {
  const result = await cleanUpTrash();
  req.log.info({ job: "trash", result }, "Job finished");
  res.json({ data: result });
}
