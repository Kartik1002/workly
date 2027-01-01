// Tests that Vercel's settings fit the API: its variables, the scheduled addresses and the size of uploads.

import { readFileSync } from "node:fs";

import { ATTACHMENT_MAX_BYTES } from "@workly/shared";
import { describe, expect, it } from "vitest";

import { parseEnv } from "../src/config/env.js";
import { jobsRouter } from "../src/routes/jobs.routes.js";

const DATABASE_URL = "postgresql://user:pass@localhost:5432/db";
const vercel = { VERCEL: "1", VERCEL_PROJECT_PRODUCTION_URL: "my-app.vercel.app", DATABASE_URL };

describe("settings on Vercel", () => {
  it("accept every address of the deployment itself, and link to the main one", () => {
    const own = parseEnv({ ...vercel, VERCEL_URL: "my-app-abc123-team.vercel.app", VERCEL_BRANCH_URL: "my-app-git-main-team.vercel.app" });
    expect(own.CORS_ORIGINS).toEqual(["https://my-app.vercel.app", "https://my-app-git-main-team.vercel.app", "https://my-app-abc123-team.vercel.app"]);
    expect(own).toMatchObject({ WEB_ORIGIN: "https://my-app.vercel.app", API_ORIGIN: "https://my-app.vercel.app" });
    // One project's addresses say nothing about another's.
    expect(own.CORS_ORIGINS).not.toContain("https://my-app-other-team.vercel.app");
  });

  it("needs only the database address", () => {
    expect(parseEnv(vercel)).toMatchObject({
      NODE_ENV: "production",
      TRUST_PROXY_HOPS: 1,
      CORS_ORIGINS: ["https://my-app.vercel.app"],
      API_ORIGIN: "https://my-app.vercel.app",
      WEB_ORIGIN: "https://my-app.vercel.app",
    });
  });

  it("lets variables set by hand win, and ignores empty ones", () => {
    const own = parseEnv({ ...vercel, VERCEL_URL: "my-app-abc123-team.vercel.app", CORS_ORIGINS: "https://www.example.com", API_ORIGIN: "" });
    expect(own).toMatchObject({ CORS_ORIGINS: ["https://www.example.com"], WEB_ORIGIN: "https://www.example.com", API_ORIGIN: "https://my-app.vercel.app" });
  });

  it("changes nothing on other hosts", () => {
    expect(() => parseEnv({ VERCEL_PROJECT_PRODUCTION_URL: "my-app.vercel.app", DATABASE_URL })).toThrow(/CORS_ORIGINS/);
  });
});

it("schedules every job, once a day", () => {
  const { schedules } = JSON.parse(readFileSync(new URL("../../vercel.json", import.meta.url), "utf8")) as {
    schedules: Record<string, { path: string; schedule: string; requestMethod: string }>;
  };
  const jobs = jobsRouter.stack.flatMap(({ route }) => (route ? [`/api/v1/jobs${route.path}`] : []));
  expect(Object.values(schedules).map(({ path }) => path).sort()).toEqual(jobs.sort());
  for (const { schedule, requestMethod } of Object.values(schedules)) {
    expect(schedule).toMatch(/^\d+ \d+ \* \* \*$/);
    expect(requestMethod).toBe("GET");
  }
});

it("keeps uploads below Vercel's 4.5 MB", () => {
  expect(ATTACHMENT_MAX_BYTES).toBeLessThan(4_500_000);
});
