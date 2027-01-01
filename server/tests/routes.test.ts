// Tests that no route works without a session or from another website, and what is logged.

import request from "supertest";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/database/prisma.js", () => ({ prisma: { session: { findFirst: () => Promise.resolve(null) } } }));

import { createApp } from "../src/app.js";
import { SESSION_COOKIE_NAME } from "../src/config/session.js";
import { withoutQuery } from "../src/middlewares/request-logger.js";
import { listProtectedRoutes, nestedRouterCount } from "./list-routes.js";

const app = createApp();
const routes = listProtectedRoutes();
const toUrl = (path: string) => `/api/v1${path.replace(/:\w+/g, "0199d9d2-7c11-7a4e-9a53-0d8a1f0e4c11")}`;

describe("every route", () => {
  it("is known to these tests", () => {
    // Health, sign-in and jobs are tested on their own. Add any other new router to list-routes.ts.
    expect(nestedRouterCount).toBe(3 + 3);
    expect(routes.length).toBeGreaterThan(60);
  });

  it.each(routes)("refuses $method $path without a session", async ({ method, path }) => {
    await request(app)[method](toUrl(path)).expect(401);
    await request(app)[method](toUrl(path)).set("Cookie", `${SESSION_COOKIE_NAME}=made-up`).expect(401);
  });

  it.each(routes.filter(({ method }) => method !== "get"))("refuses $method $path from another website", async ({ method, path }) => {
    const response = await request(app)[method](toUrl(path)).set("Origin", "https://evil.example").expect(403);
    expect(response.headers["access-control-allow-origin"]).not.toBe("https://evil.example");
  });
});

describe("limits and logs", () => {
  it("limits requests, but never the health check", async () => {
    const limited = await request(app).get("/api/v1/tasks");
    expect(limited.headers["ratelimit-policy"]).toBeDefined();
    const health = await request(app).get("/api/v1/health").expect(200);
    expect(health.headers["ratelimit-policy"]).toBeUndefined();
  });

  it("keeps codes, file names and searches out of the logs", () => {
    const logged = withoutQuery({ url: "/api/v1/auth/oauth/google/callback?code=secret", query: { code: "secret" }, method: "GET" });
    expect(logged).toEqual({ url: "/api/v1/auth/oauth/google/callback", query: undefined, method: "GET" });
  });
});
