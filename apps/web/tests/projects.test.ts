import { describe, expect, it } from "vitest";

import { describeActivity } from "@/features/projects/project-activity";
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

  it("words the same action differently for a project and a task", () => {
    const task = { id: "1", key: "ATL-1", title: "Test" };
    expect(describeActivity({ action: "STATUS_CHANGED", detail: "AT_RISK", task: null })).toBe("changed the status to At Risk");
    expect(describeActivity({ action: "STATUS_CHANGED", detail: "IN_REVIEW", task })).toBe("changed the status to In Review");
    expect(describeActivity({ action: "CREATED", detail: null, task })).toBe("created a task");
  });

  it("sends only edited fields", () => {
    expect(pickChanged({ name: "New", ownerId: null }, { ownerId: true })).toEqual({ ownerId: null });
  });
});
