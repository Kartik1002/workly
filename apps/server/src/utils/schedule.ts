// Repeats a job inside the API process.

import { logger } from "./logger.js";

/**
 * Runs a job now and then again after each pause. Returns a function that stops it and waits for a run in progress.
 * Jobs must be safe to repeat and to run on several servers at once, because each server has its own schedule.
 */
export function scheduleJob(name: string, intervalMinutes: number, job: () => Promise<unknown>): () => Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  let isStopped = false;

  const run = async (): Promise<void> => {
    try {
      logger.info({ job: name, result: await job() }, "Job finished");
    } catch (error) {
      // The next run finds the same work again, so nothing is lost.
      logger.error({ err: error, job: name }, "Job failed");
    }
    if (isStopped) return;
    // Counted from the end of a run, so that two never overlap.
    timer = setTimeout(() => {
      current = run();
    }, intervalMinutes * 60_000);
    timer.unref();
  };
  let current = run();

  return () => {
    isStopped = true;
    clearTimeout(timer);
    return current;
  };
}
