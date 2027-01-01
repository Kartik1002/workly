// Calendar dates as YYYY-MM-DD text. Using text avoids moving a day when the time zone changes.

import type { DateString, Timestamp } from "@/types/common";

const DAY_MS = 86_400_000;

/** Formats in the viewer's time zone. `toISOString` would shift the day for zones ahead of UTC. */
export function toDateString(date: Date): DateString {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** `new Date("2026-01-31")` means midnight UTC, which can be the previous local day, so parse by parts. */
export function parseDateString(value: DateString): Date {
  const [year = 0, month = 1, day = 1] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

let companyTimeZone: string | undefined;

/** Called with the signed-in person, before any page is shown. */
export function setCompanyTimeZone(timeZone: string | undefined): void {
  companyTimeZone = timeZone;
}

/** The day in the company's time zone, so that everyone sees the same task as overdue, wherever they are. */
export function today(): DateString {
  const parts = new Intl.DateTimeFormat("en", { timeZone: companyTimeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function addDays(value: DateString, days: number): DateString {
  const date = parseDateString(value);
  date.setDate(date.getDate() + days);
  return toDateString(date);
}

/** Whole days from one date to another. Rounded because DST days are not 24 hours. */
export function daysBetween(from: DateString, to: DateString): number {
  return Math.round((parseDateString(to).getTime() - parseDateString(from).getTime()) / DAY_MS);
}

/** Negative in the past, 0 today. */
export function daysUntil(value: DateString): number {
  return daysBetween(today(), value);
}

const shortDate = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });
const longDate = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" });
const relativeTime = new Intl.RelativeTimeFormat("en");
const dateTime = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

export function formatShortDate(value: DateString): string {
  return shortDate.format(parseDateString(value));
}

export function formatDate(value: DateString): string {
  return longDate.format(parseDateString(value));
}

export function formatTimestampDate(value: Timestamp): string {
  return longDate.format(new Date(value));
}

export function formatDateTime(value: Timestamp): string {
  return dateTime.format(new Date(value));
}

export function formatRemainingDays(value: DateString): string {
  const days = daysUntil(value);
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  if (days === -1) return "1 day overdue";
  return days < 0 ? `${-days} days overdue` : `${days} days left`;
}

/** "2 hours ago" and "3 days ago", then the date once a week has passed. */
export function formatRelativeTime(value: Timestamp): string {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return relativeTime.format(-minutes, "minute");
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return relativeTime.format(-hours, "hour");
  const days = Math.floor(hours / 24);
  return days < 7 ? relativeTime.format(-days, "day") : formatTimestampDate(value);
}
