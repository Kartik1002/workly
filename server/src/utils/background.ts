// Work that continues after the answer was sent.

import { waitUntil } from "@vercel/functions";

import { logger } from "./logger.js";

const running = new Set<Promise<void>>();

/**
 * Starts work that the person does not have to wait for. Vercel pauses a function once it has answered, unless it is told
 * to wait, which `waitUntil` does. Elsewhere that call does nothing, because the process keeps running. Only for work that
 * may be lost if the process dies, or that is found again later.
 */
export function runInBackground(name: string, work: () => Promise<unknown>): void {
  const task = work()
    .then(() => undefined)
    .catch((error: unknown) => logger.error({ err: error, work: name }, "Background work failed"))
    .finally(() => running.delete(task));
  running.add(task);
  waitUntil(task);
}

/** Resolves once everything has finished that was running at this moment. For a clean stop, and for tests. */
export async function backgroundWorkDone(): Promise<void> {
  await Promise.all(running);
}
