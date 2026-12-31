// Tests helpers of the project screens.

import { describe, expect, it } from "vitest";

import { isFinished } from "@/features/projects/project-dates";
import { daysBetween } from "@/lib/dates";
import { pickChanged } from "@/lib/form-errors";

describe("project screens", () => {
  it("never calls a closed or archived project overdue", () => {
    expect(isFinished({ status: "AT_RISK", isArchived: false })).toBe(false);
    expect(isFinished({ status: "COMPLETED", isArchived: false })).toBe(true);
    expect(isFinished({ status: "CANCELLED", isArchived: false })).toBe(true);
    expect(isFinished({ status: "ACTIVE", isArchived: true })).toBe(true);
  });

  it("measures the forecast against the agreed date", () => {
    // Clocks go forward in between, so one of the days has 23 hours.
    expect(daysBetween("2026-03-28", "2026-04-04")).toBe(7);
    expect(daysBetween("2026-04-04", "2026-03-28")).toBe(-7);
  });

  it("sends only edited fields", () => {
    expect(pickChanged({ name: "New", ownerId: null }, { ownerId: true })).toEqual({ ownerId: null });
  });
});
