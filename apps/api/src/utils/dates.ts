/** Formats a DATE column, which Prisma returns as midnight UTC. */
export function toDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Today plus some days as midnight UTC, for comparing with DATE columns. */
export function utcToday(offsetDays = 0): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offsetDays));
}
