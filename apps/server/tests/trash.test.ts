// Tests expiry dates, the input of the trash, and repeated jobs.

import { purgeTaskInputSchema, updateTrashPolicyInputSchema } from "@workly/shared";
import { describe, expect, it, vi } from "vitest";

import { scheduleJob } from "../src/utils/schedule.js";
import { daysLeft, trashCutoff, trashExpiry } from "../src/utils/trash-dates.js";

const at = (value: string) => new Date(value);

describe("trash dates", () => {
  it.each([15, 30])("expires exactly %i days after deletion", (days) => {
    const deletedAt = at("2026-01-10T08:30:00.000Z");
    const expiresAt = trashExpiry(deletedAt, days);
    expect(expiresAt.getTime() - deletedAt.getTime()).toBe(days * 86_400_000);
    // The date shown and the moment of the clean-up must agree.
    expect(trashCutoff(days, expiresAt)).toEqual(deletedAt);
  });

  it("rounds the remaining days up, and never below zero", () => {
    const expiresAt = at("2026-02-09T08:30:00.000Z");
    expect(daysLeft(expiresAt, at("2026-01-10T08:30:00.000Z"))).toBe(30);
    expect(daysLeft(expiresAt, at("2026-02-09T08:29:59.000Z"))).toBe(1);
    expect(daysLeft(expiresAt, expiresAt)).toBe(0);
    expect(daysLeft(expiresAt, at("2027-01-01T00:00:00.000Z"))).toBe(0);
  });
});

describe("trash input", () => {
  it.each([undefined, {}, { confirmation: "delete" }, { confirmation: "DELETE " }, { confirmation: true }, { confirmation: "DELETE", force: true }])(
    "refuses %j as confirmation",
    (input) => expect(purgeTaskInputSchema.safeParse(input).success).toBe(false),
  );

  it("accepts only the two retention periods", () => {
    const accepts = (retentionDays: unknown) => updateTrashPolicyInputSchema.safeParse({ retentionDays }).success;
    expect([15, 30].map(accepts)).toEqual([true, true]);
    expect([0, -1, 7, 16, 365, "30", null].some(accepts)).toBe(false);
  });
});

describe("scheduleJob", () => {
  it("runs again after a failure, and not after it was stopped", async () => {
    vi.useFakeTimers();
    const job = vi.fn().mockRejectedValueOnce(new Error("Database asleep")).mockResolvedValue(1);
    const stop = scheduleJob("test", 10, job);
    await vi.advanceTimersByTimeAsync(0);
    expect(job).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(job).toHaveBeenCalledTimes(2);
    await stop();
    await vi.advanceTimersByTimeAsync(60 * 60_000);
    expect(job).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
});
