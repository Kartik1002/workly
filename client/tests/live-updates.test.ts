// Tests when an open page asks for changes, and what it loads again.

import { describe, expect, it } from "vitest";

import { delayUntilNextCheck, findStaleData } from "@/lib/live-updates";

describe("live updates", () => {
  it("asks less often when nobody uses the page", () => {
    expect(delayUntilNextCheck(0)).toBe(10_000);
    expect(delayUntilNextCheck(4 * 60_000)).toBe(10_000);
    expect(delayUntilNextCheck(6 * 60_000)).toBe(60_000);
  });

  it("loads only what changed, and nothing after the first answer", () => {
    const before = { projects: "2-10", notifications: "3-1" };
    expect(findStaleData(undefined, before)).toEqual([]);
    expect(findStaleData(before, { ...before })).toEqual([]);
    expect(findStaleData(before, { ...before, notifications: "4-1" })).toEqual(["notifications"]);
    expect(findStaleData(before, { ...before, projects: "2-11" })).toContain("tasks");
    expect(findStaleData(before, { ...before, projects: "2-11" })).not.toContain("notifications");
  });
});
