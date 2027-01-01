// Starts the API: opens the port, starts the hourly jobs, and stops cleanly when the host asks.

import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./database/prisma.js";
import { deliverNotificationEmails } from "./services/notification-emails.service.js";
import { sendDeadlineReminders } from "./services/reminders.service.js";
import { cleanUpTrash } from "./services/trash.service.js";
import { backgroundWorkDone } from "./utils/background.js";
import { logger } from "./utils/logger.js";
import { scheduleJob } from "./utils/schedule.js";

const SHUTDOWN_TIMEOUT_MS = 10_000;
/** Longer than the 60 seconds of common proxies. If the API closed idle connections first, some requests would fail with 502. */
const KEEP_ALIVE_MS = 65_000;

// After an unexpected error the state is unknown, so the process ends and the host starts a new one. The log says why.
process.on("uncaughtException", (error, origin) => {
  logger.fatal({ err: error, origin }, "Unexpected error, stopping");
  process.exit(1);
});

const server = createApp().listen(env.PORT, (error?: Error) => {
  if (error) {
    logger.fatal({ err: error }, "API failed to start");
    process.exit(1);
  }
  logger.info(`API listening on http://localhost:${env.PORT}`);
});

/** Emails are part of the job, so that one that failed is tried again within the hour. */
const remind = async () => ({ reminders: await sendDeadlineReminders(), emails: await deliverNotificationEmails() });

const stopJobs = [
  ...(env.REMINDER_INTERVAL_MINUTES > 0 ? [scheduleJob("reminders", env.REMINDER_INTERVAL_MINUTES, remind)] : []),
  ...(env.TRASH_CLEANUP_INTERVAL_MINUTES > 0 ? [scheduleJob("trash", env.TRASH_CLEANUP_INTERVAL_MINUTES, () => cleanUpTrash())] : []),
];

server.keepAliveTimeout = KEEP_ALIVE_MS;
server.headersTimeout = KEEP_ALIVE_MS + 1_000;

/** Lets requests and jobs in progress finish, then closes the database pool. */
function shutdown(signal: NodeJS.Signals): void {
  logger.info(`${signal} received, shutting down`);
  setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();

  const jobsDone = Promise.all(stopJobs.map((stop) => stop()));
  server.close(() => {
    void jobsDone
      .then(backgroundWorkDone)
      .then(() => prisma.$disconnect())
      .finally(() => process.exit(0));
  });
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
