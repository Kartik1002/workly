// Decides how often an open page asks for changes, and what has to be loaded again.

import type { Changes } from "@workly/shared";

const ACTIVE_MS = 10_000;
/** A forgotten tab must not keep the API and the database busy all night. */
const IDLE_MS = 60_000;
const IDLE_AFTER_MS = 5 * 60_000;

export function delayUntilNextCheck(msSinceLastInput: number): number {
  return msSinceLastInput < IDLE_AFTER_MS ? ACTIVE_MS : IDLE_MS;
}

/** First words of the query keys that show something from inside projects. */
const PROJECT_DATA = ["tasks", "projects", "dashboard", "time", "employees", "allocations"];

/** The first answer is only remembered: the page has just been loaded. */
export function findStaleData(before: Changes | undefined, now: Changes): string[] {
  if (!before) return [];
  return [...(before.projects === now.projects ? [] : PROJECT_DATA), ...(before.notifications === now.notifications ? [] : ["notifications"])];
}
