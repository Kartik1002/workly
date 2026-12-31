// Calendar days in UTC, as the database stores them.

/** Formats a DATE column, which Prisma returns as midnight UTC. */
export function toDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

const shortDate = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** A DATE column for people: "Mar 9, 2027". */
export function formatDate(date: Date): string {
  return shortDate.format(date);
}

/** Today plus some days as midnight UTC, for comparing with DATE columns. */
export function utcToday(offsetDays = 0): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offsetDays));
}
