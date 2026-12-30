import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./database/prisma.js";
import { sendDeadlineReminders } from "./services/reminders.service.js";
import { cleanUpTrash } from "./services/trash.service.js";
import { logger } from "./utils/logger.js";
import { scheduleJob } from "./utils/schedule.js";

const SHUTDOWN_TIMEOUT_MS = 10_000;

const server = createApp().listen(env.PORT, (error?: Error) => {
  if (error) {
    logger.fatal({ err: error }, "API failed to start");
    process.exit(1);
  }
  logger.info(`API listening on http://localhost:${env.PORT}`);
});

const stopJobs = [
  ...(env.REMINDER_INTERVAL_MINUTES > 0 ? [scheduleJob("reminders", env.REMINDER_INTERVAL_MINUTES, () => sendDeadlineReminders())] : []),
  ...(env.TRASH_CLEANUP_INTERVAL_MINUTES > 0 ? [scheduleJob("trash", env.TRASH_CLEANUP_INTERVAL_MINUTES, () => cleanUpTrash())] : []),
];

/** Lets requests and jobs in progress finish, then closes the database pool. */
function shutdown(signal: NodeJS.Signals): void {
  logger.info(`${signal} received, shutting down`);
  setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();

  const jobsDone = Promise.all(stopJobs.map((stop) => stop()));
  server.close(() => {
    void jobsDone
      .then(() => prisma.$disconnect())
      .finally(() => process.exit(0));
  });
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
