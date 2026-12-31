// Tests the application's frame: health checks, error answers and security headers.

import { apiErrorResponseSchema, healthSchema } from "@workly/shared";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const queryRaw = vi.hoisted(() => vi.fn());
vi.mock("../src/database/prisma.js", () => ({ prisma: { $queryRaw: queryRaw } }));

import { createApp } from "../src/app.js";

const app = createApp();

function errorOf(response: request.Response) {
  return apiErrorResponseSchema.parse(response.body).error;
}

describe("health", () => {
  beforeEach(() => {
    queryRaw.mockReset();
  });

  it("reports liveness without touching the database", async () => {
    const response = await request(app).get("/api/v1/health").expect(200);

    const body = response.body as { data: unknown };
    expect(healthSchema.parse(body.data).status).toBe("ok");
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it("reports readiness when the database answers", async () => {
    queryRaw.mockResolvedValue([{ "?column?": 1 }]);

    const response = await request(app).get("/api/v1/health/ready").expect(200);

    expect(response.body).toEqual({ data: { status: "ok", database: "connected" } });
  });

  it("returns 503 without leaking details when the database is down", async () => {
    queryRaw.mockRejectedValue(new Error("password authentication failed for user secret_user"));

    const response = await request(app).get("/api/v1/health/ready").expect(503);

    expect(errorOf(response).code).toBe("DATABASE_UNAVAILABLE");
    expect(response.text).not.toContain("secret_user");
  });
});

describe("error handling", () => {
  it("returns the standard error format, with a traceable ID, for unknown routes", async () => {
    const response = await request(app).get("/missing").expect(404);

    expect(errorOf(response).code).toBe("NOT_FOUND");
    expect(errorOf(response).requestId).toBe(response.headers["x-request-id"]);
  });

  it("returns 400 for malformed JSON", async () => {
    const response = await request(app)
      .post("/api/v1/missing")
      .set("Content-Type", "application/json")
      .send("{not json")
      .expect(400);

    expect(errorOf(response).code).toBe("BAD_REQUEST");
  });
});

describe("security headers", () => {
  it("allows a configured origin and ignores any other", async () => {
    const allowed = await request(app).get("/api/v1/health").set("Origin", "http://localhost:3000");
    const blocked = await request(app).get("/api/v1/health").set("Origin", "https://evil.example");

    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:3000");
    expect(blocked.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("sets Helmet headers and hides the framework", async () => {
    const response = await request(app).get("/api/v1/health");

    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["x-powered-by"]).toBeUndefined();
  });
});
