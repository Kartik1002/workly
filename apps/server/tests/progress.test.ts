// Tests the calculation of progress.

import type { TaskStatusKey } from "@workly/shared";
import { describe, expect, it } from "vitest";

import { calculateProgress } from "../src/policies/progress.js";

const progress = (counts: Partial<Record<TaskStatusKey, number>>) =>
  calculateProgress(Object.entries(counts).map(([status, count]) => ({ status: status as TaskStatusKey, count })));

describe("calculateProgress", () => {
  it("divides completed tasks by eligible ones", () => {
    expect(progress({ BACKLOG: 1, IN_REVIEW: 1, COMPLETED: 2 })).toEqual({ completedTasks: 2, eligibleTasks: 4, percent: 50 });
  });

  it("ignores cancelled tasks on both sides", () => {
    expect(progress({ TESTING: 1, COMPLETED: 1, CANCELLED: 8 })).toEqual({ completedTasks: 1, eligibleTasks: 2, percent: 50 });
  });

  it("has no percentage without eligible tasks", () => {
    expect(progress({}).percent).toBeNull();
    expect(progress({ CANCELLED: 3 })).toEqual({ completedTasks: 0, eligibleTasks: 0, percent: null });
  });

  it("reaches 100 only when everything is done", () => {
    expect(progress({ BACKLOG: 1, COMPLETED: 999 }).percent).toBe(99);
    expect(progress({ COMPLETED: 3 }).percent).toBe(100);
  });
});
