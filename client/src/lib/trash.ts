// Words for the time a deleted task has left.

/** 0 means that the task has expired, and that the next clean-up removes it. */
export function formatDaysLeft(days: number): string {
  if (days === 0) return "Removed soon";
  return days === 1 ? "1 day" : `${days} days`;
}
