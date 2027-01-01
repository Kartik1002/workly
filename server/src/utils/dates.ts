// Calendar days. The database stores a day without a time, and a company's time zone decides which day it is now.

const DAY_MS = 86_400_000;

/** Formats a DATE column, which Prisma returns as midnight UTC. */
export function toDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

const shortDate = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** A DATE column for people: "Mar 9, 2027". */
export function formatDate(date: Date): string {
  return shortDate.format(date);
}

/** What clocks in a time zone show at a moment, written down as if it were UTC. */
function wallTime(moment: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(moment);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
}

/** Today in a time zone plus some days, as midnight UTC, for comparing with DATE columns. */
export function todayIn(timeZone: string, offsetDays = 0): Date {
  return new Date((Math.floor(wallTime(new Date(), timeZone) / DAY_MS) + offsetDays) * DAY_MS);
}

/** The day on which a moment falls in a time zone. */
export function dayOf(timeZone: string, moment: Date): string {
  return toDateOnly(new Date(wallTime(moment, timeZone)));
}

/** The moment at which a day such as "2027-03-09", plus some days, begins in a time zone. For comparing with timestamps. */
export function startOfDayIn(timeZone: string, day: string, offsetDays = 0): Date {
  const midnight = new Date(day).getTime() + offsetDays * DAY_MS;
  const offsetAt = (moment: number) => wallTime(new Date(moment), timeZone) - moment;
  // The offset at midnight UTC can differ from the one at local midnight when the clocks change that day.
  const estimate = midnight - offsetAt(midnight);
  return new Date(midnight - offsetAt(estimate));
}
