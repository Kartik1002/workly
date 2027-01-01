// The one definition of progress, for projects, milestones and deliverables.

import type { Progress, TaskStatusKey } from "@workly/shared";

/**
 * Completed eligible tasks divided by all eligible tasks. Cancelled tasks are not eligible; the caller leaves out
 * deleted ones. The result is always calculated from the current statuses and never stored, so reopening a task
 * lowers it at once.
 */
export function calculateProgress(groups: readonly { status: TaskStatusKey; count: number }[]): Progress {
  let completedTasks = 0;
  let eligibleTasks = 0;
  for (const { status, count } of groups) {
    if (status === "CANCELLED") continue;
    eligibleTasks += count;
    if (status === "COMPLETED") completedTasks += count;
  }
  return {
    completedTasks,
    eligibleTasks,
    // Rounded down, so that 100% always means that everything is done.
    percent: eligibleTasks === 0 ? null : Math.floor((completedTasks / eligibleTasks) * 100),
  };
}
