// Tests the words for the days left in the trash.

import { describe, expect, it } from "vitest";

import { formatDaysLeft } from "@/lib/trash";

describe("formatDaysLeft", () => {
  it("names the remaining time, and says when it is over", () => {
    expect([0, 1, 2, 30].map(formatDaysLeft)).toEqual(["Removed soon", "1 day", "2 days", "30 days"]);
  });
});
