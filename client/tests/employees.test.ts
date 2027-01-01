// Tests query strings and generated passwords.

import { newPasswordSchema } from "@workly/shared";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/config/env", () => ({ env: { NEXT_PUBLIC_API_URL: "http://localhost:4000" } }));

import { generatePassword } from "../src/lib/passwords";
import { toQueryString } from "../src/services/api-client";

describe("toQueryString", () => {
  it("leaves out cleared filters and encodes the rest", () => {
    expect(toQueryString({ search: "a&b c", role: undefined, skillIds: "", page: 2 })).toBe("?search=a%26b+c&page=2");
    expect(toQueryString({ search: undefined })).toBe("");
  });
});

describe("generatePassword", () => {
  it("gives a different, acceptable password each time", () => {
    const [first, second] = [generatePassword(), generatePassword()];
    expect(first).not.toBe(second);
    expect(newPasswordSchema.safeParse(first).success).toBe(true);
  });
});
