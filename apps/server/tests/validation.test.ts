// Tests the checks of requests and environment variables.

import { describe, expect, it } from "vitest";
import { z } from "zod";

import { parseEnv } from "../src/config/env.js";
import { parseInput } from "../src/validators/parse-input.js";

describe("parseInput", () => {
  const schema = z.object({ page: z.coerce.number().int().positive() });

  it("returns typed, converted data", () => {
    expect(parseInput(schema, { page: "2" })).toEqual({ page: 2 });
  });

  it("refuses a zero character at any depth, which the database cannot store", () => {
    const schema = z.object({ tags: z.array(z.string()) });
    expect(() => parseInput(schema, { tags: ["ok", "a\0b"] })).toThrow(expect.objectContaining({ statusCode: 400, details: [expect.objectContaining({ path: "tags.1" })] }));
  });

  it("throws a 400 that names the invalid field", () => {
    expect(() => parseInput(schema, { page: "0" })).toThrow(
      expect.objectContaining({
        statusCode: 400,
        code: "VALIDATION_ERROR",
        details: [expect.objectContaining({ path: "page" })],
      }),
    );
  });
});

describe("parseEnv", () => {
  const valid = {
    DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
    CORS_ORIGINS: "http://localhost:3000, https://app.example.com",
  };

  it("splits origins and applies defaults", () => {
    expect(parseEnv(valid)).toMatchObject({
      PORT: 4000,
      CORS_ORIGINS: ["http://localhost:3000", "https://app.example.com"],
    });
  });

  it("rejects an origin with a trailing slash, which would never match", () => {
    expect(() => parseEnv({ ...valid, CORS_ORIGINS: "http://localhost:3000/" })).toThrow(/CORS_ORIGINS/);
  });

  it("names the invalid variable without printing its value", () => {
    const parse = () => parseEnv({ ...valid, DATABASE_URL: "mysql://root:hunter2@localhost/db" });

    expect(parse).toThrow(/DATABASE_URL/);
    expect(parse).not.toThrow(/hunter2/);
  });

  it("refuses half-configured sign-in providers without printing the secret", () => {
    expect(() => parseEnv({ ...valid, GOOGLE_CLIENT_ID: "id" })).toThrow(/GOOGLE_CLIENT_SECRET/);
    const parse = () => parseEnv({ ...valid, GITHUB_CLIENT_SECRET: "hunter2" });
    expect(parse).toThrow(/GITHUB_CLIENT_ID/);
    expect(parse).not.toThrow(/hunter2/);
  });

  it("requires the public API address for sign-in providers in production", () => {
    const production = { ...valid, NODE_ENV: "production", GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "secret" };
    expect(() => parseEnv(production)).toThrow(/API_ORIGIN/);
    expect(parseEnv({ ...production, API_ORIGIN: "https://api.example.com" }).API_ORIGIN).toBe("https://api.example.com");
    expect(parseEnv({ ...valid, NODE_ENV: "production" }).API_ORIGIN).toBe("http://localhost:4000");
  });
});
