// Tests calendar dates, in a time zone where simple date code goes wrong.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { addDays, daysUntil, formatRelativeTime, formatRemainingDays, parseDateString, setCompanyTimeZone, today, toDateString } from "../src/lib/dates";

describe("dates", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // Already 28 March in Stockholm, still 27 March in UTC.
    vi.setSystemTime(new Date("2026-03-27T23:30:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("uses the viewer's calendar day rather than the UTC day", () => {
    expect(today()).toBe("2026-03-28");
  });

  it("uses the company's calendar day for everyone once it is known", () => {
    setCompanyTimeZone("America/New_York");
    expect(today()).toBe("2026-03-27");
    expect(formatRemainingDays("2026-03-27")).toBe("Due today");
    setCompanyTimeZone("Asia/Kolkata");
    expect(today()).toBe("2026-03-28");
    setCompanyTimeZone(undefined);
  });

  it("round-trips a date without shifting the day", () => {
    expect(toDateString(parseDateString("2026-01-31"))).toBe("2026-01-31");
  });

  it("crosses month ends and leap days", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("counts whole days across a clock change", () => {
    // Clocks go forward on 29 March, so that day has 23 hours.
    expect(daysUntil("2026-03-30")).toBe(2);
  });

  it.each([
    ["2026-03-26", "2 days overdue"],
    ["2026-03-27", "1 day overdue"],
    ["2026-03-28", "Due today"],
    ["2026-03-29", "Due tomorrow"],
    ["2026-04-02", "5 days left"],
  ])("describes %s as %s", (date, expected) => {
    expect(formatRemainingDays(date)).toBe(expected);
  });

  it("describes recent moments relative to now", () => {
    expect(formatRelativeTime("2026-03-27T23:29:40Z")).toBe("Just now");
    expect(formatRelativeTime("2026-03-27T23:29:00Z")).toBe("1 minute ago");
    expect(formatRelativeTime("2026-03-27T21:30:00Z")).toBe("2 hours ago");
    expect(formatRelativeTime("2026-03-24T23:30:00Z")).toBe("3 days ago");
    expect(formatRelativeTime("2026-03-20T12:00:00Z")).toBe("Mar 20, 2026");
  });
});
