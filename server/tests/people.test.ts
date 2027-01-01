// Tests recognising pictures and the input of the people search.

import { listUsersQuerySchema } from "@workly/shared";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/database/prisma.js", () => ({ prisma: {} }));

import { detectImageType } from "../src/services/avatars.service.js";
import { escapeLike } from "../src/utils/prisma-errors.js";

describe("detectImageType", () => {
  it.each([
    ["image/jpeg", [0xff, 0xd8, 0xff, 0xe0]],
    ["image/png", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
    ["image/webp", [...Buffer.from("RIFF\0\0\0\0WEBP")]],
    [null, [...Buffer.from("<svg onload='alert(1)'>")]],
    [null, []],
  ])("recognises %s", (type, bytes) => {
    expect(detectImageType(new Uint8Array(bytes))).toBe(type);
  });
});

describe("people search", () => {
  it("treats SQL wildcards as ordinary characters", () => {
    expect(escapeLike("50%_a\\b")).toBe("50\\%\\_a\\\\b");
  });

  it("splits skill IDs, removes repeats and applies defaults", () => {
    const id = "0199d9d2-7c11-7a4e-9a53-0d8a1f0e4c11";
    expect(listUsersQuerySchema.parse({ skillIds: `${id},${id}` })).toMatchObject({
      skillIds: [id],
      page: 1,
      sortBy: "name",
      sortDirection: "asc",
    });
  });

  it.each([{ skillIds: "react" }, { sortBy: "passwordHash" }, { pageSize: "1000" }, { page: "0" }, { status: "x" }])(
    "refuses %o",
    (query) => {
      expect(listUsersQuerySchema.safeParse(query).success).toBe(false);
    },
  );
});
