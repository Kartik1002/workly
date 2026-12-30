/**
 * Sends the deadline reminders once, for hosts that have their own scheduler.
 *
 *   npm run reminders:send
 */
import { prisma } from "../database/prisma.js";
import { sendDeadlineReminders } from "../services/reminders.service.js";

try {
  console.log(`New reminders: ${await sendDeadlineReminders()}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
