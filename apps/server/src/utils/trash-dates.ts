// Calculates when a deleted task expires.

const DAY_MS = 24 * 60 * 60_000;

/** The moment from which the clean-up may remove a deleted task. */
export function trashExpiry(deletedAt: Date, retentionDays: number): Date {
  return new Date(deletedAt.getTime() + retentionDays * DAY_MS);
}

/** Tasks deleted at or before this moment have expired. */
export function trashCutoff(retentionDays: number, now = new Date()): Date {
  return new Date(now.getTime() - retentionDays * DAY_MS);
}

/** Rounded up, so the last hours still count as one day. 0 once it has expired. */
export function daysLeft(expiresAt: Date, now = new Date()): number {
  return Math.max(0, Math.ceil((expiresAt.getTime() - now.getTime()) / DAY_MS));
}
