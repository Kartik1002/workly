/**
 * Permanently removes expired tasks from the trash once, for hosts that have their own scheduler.
 *
 *   npm run trash:clean
 */
import { prisma } from "../database/prisma.js";
import { cleanUpTrash } from "../services/trash.service.js";

try {
  const { tasks, files } = await cleanUpTrash();
  console.log(`Removed tasks: ${tasks}, removed files: ${files}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
