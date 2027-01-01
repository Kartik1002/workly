// Tests that only the host's scheduler can start the daily jobs.

import request from "supertest";
import { beforeEach, expect, it, vi } from "vitest";

const secret = vi.hoisted(() => (process.env.CRON_SECRET = "a-secret-only-for-tests"));
const jobs = vi.hoisted(() => ({ sendDeadlineReminders: vi.fn(), cleanUpTrash: vi.fn() }));
vi.mock("../src/services/reminders.service.js", () => ({ sendDeadlineReminders: jobs.sendDeadlineReminders }));
vi.mock("../src/services/trash.service.js", () => ({ cleanUpTrash: jobs.cleanUpTrash }));

import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";

const app = createApp();
const start = (job: string, authorization?: string) => {
  const call = request(app).get(`/api/v1/jobs/${job}`);
  return authorization === undefined ? call : call.set("Authorization", authorization);
};

beforeEach(() => {
  env.CRON_SECRET = secret;
  jobs.sendDeadlineReminders.mockReset().mockResolvedValue(3);
  jobs.cleanUpTrash.mockReset().mockResolvedValue({ tasks: 2, files: 1 });
});

it("runs the jobs for the scheduler", async () => {
  expect((await start("reminders", `Bearer ${secret}`).expect(200)).body).toEqual({ data: { reminders: 3, emails: 0 } });
  expect((await start("trash", `Bearer ${secret}`).expect(200)).body).toEqual({ data: { tasks: 2, files: 1 } });
});

it.each([undefined, "", "Bearer ", "Bearer wrong", secret, `Bearer ${secret}x`])("refuses %j and starts nothing", async (authorization) => {
  for (const job of ["reminders", "trash"]) await start(job, authorization).expect(401);
  expect(jobs.sendDeadlineReminders).not.toHaveBeenCalled();
  expect(jobs.cleanUpTrash).not.toHaveBeenCalled();
});

it("refuses everyone when no secret is set", async () => {
  env.CRON_SECRET = undefined;
  await start("trash", "Bearer undefined").expect(401);
  await start("trash", "Bearer ").expect(401);
  expect(jobs.cleanUpTrash).not.toHaveBeenCalled();
});

it("answers 500 when a job fails, so the host shows it as failed", async () => {
  jobs.cleanUpTrash.mockRejectedValue(new Error("database"));
  await start("trash", `Bearer ${secret}`).expect(500);
});
