// Tests which day it is in a company's time zone, and when its days begin.

import { timeZoneSchema } from "@workly/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { dayOf, startOfDayIn, toDateOnly, todayIn } from "../src/utils/dates.js";

describe("todayIn", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ["2027-03-09T20:00:00Z", "UTC", "2027-03-09"],
    ["2027-03-09T20:00:00Z", "Asia/Kolkata", "2027-03-10"],
    ["2027-03-09T18:29:59Z", "Asia/Kolkata", "2027-03-09"],
    ["2027-01-01T04:00:00Z", "America/New_York", "2026-12-31"],
    ["2026-12-31T10:30:00Z", "Pacific/Kiritimati", "2027-01-01"],
  ])("at %s in %s is %s", (now, zone, day) => {
    vi.setSystemTime(new Date(now));
    expect(toDateOnly(todayIn(zone))).toBe(day);
  });

  it("counts on across the end of a month", () => {
    vi.setSystemTime(new Date("2027-02-27T12:00:00Z"));
    expect(toDateOnly(todayIn("UTC", 2))).toBe("2027-03-01");
    expect(todayIn("Asia/Kolkata").getTime() % 86_400_000).toBe(0);
  });
});

describe("startOfDayIn", () => {
  it.each([
    ["UTC", "2027-03-09", "2027-03-09T00:00:00.000Z"],
    ["Asia/Kolkata", "2027-03-09", "2027-03-08T18:30:00.000Z"],
    // Clocks change during these days, at 2 in the morning, so midnight still has the old offset.
    ["America/New_York", "2027-03-14", "2027-03-14T05:00:00.000Z"],
    ["America/New_York", "2027-11-07", "2027-11-07T04:00:00.000Z"],
    ["Europe/Stockholm", "2027-03-28", "2027-03-27T23:00:00.000Z"],
  ])("in %s on %s", (zone, day, moment) => {
    expect(startOfDayIn(zone, day).toISOString()).toBe(moment);
  });

  it("gives days of 23 and 25 hours their real length", () => {
    const hours = (day: string) => (startOfDayIn("America/New_York", day, 1).getTime() - startOfDayIn("America/New_York", day).getTime()) / 3_600_000;
    expect([hours("2027-03-14"), hours("2027-03-15"), hours("2027-11-07")]).toEqual([23, 24, 25]);
  });
});

it("finds the day of a moment", () => {
  const moment = new Date("2027-03-09T20:00:00Z");
  expect([dayOf("UTC", moment), dayOf("Asia/Kolkata", moment)]).toEqual(["2027-03-09", "2027-03-10"]);
});

it("accepts names of time zones only", () => {
  const isValid = (value: string) => timeZoneSchema.safeParse(value).success;
  expect(["Asia/Kolkata", "UTC", "America/Argentina/Buenos_Aires"].every(isValid)).toBe(true);
  expect(["", "+05:30", "Mars/Base", "Asia/Kolkata; DROP TABLE users"].some(isValid)).toBe(false);
});
