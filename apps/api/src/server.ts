import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./database/prisma.js";
import { scheduleReminders } from "./services/reminders.service.js";
import { logger } from "./utils/logger.js";

const SHUTDOWN_TIMEOUT_MS = 10_000;

const server = createApp().listen(env.PORT, (error?: Error) => {
  if (error) {
    logger.fatal({ err: error }, "API failed to start");
    process.exit(1);
  }
  logger.info(`API listening on http://localhost:${env.PORT}`);
});

const stopReminders = env.REMINDER_INTERVAL_MINUTES > 0 ? scheduleReminders(env.REMINDER_INTERVAL_MINUTES) : undefined;

/** Lets requests and reminders in progress finish, then closes the database pool. */
function shutdown(signal: NodeJS.Signals): void {
  logger.info(`${signal} received, shutting down`);
  setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();

  const remindersDone = stopReminders?.();
  server.close(() => {
    void Promise.resolve(remindersDone)
      .then(() => prisma.$disconnect())
      .finally(() => process.exit(0));
  });
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
