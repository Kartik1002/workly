// Tests that signing in never leads to another website.

import { describe, expect, it } from "vitest";

import { getSafePath } from "../src/lib/safe-path";

describe("getSafePath", () => {
  it("keeps paths inside the application", () => {
    expect(getSafePath("/projects/1?view=board")).toBe("/projects/1?view=board");
  });

  it.each([null, "", "projects", "https://evil.example", "//evil.example", "/\\evil.example", "/x/..//evil.example", "javascript:alert(1)"])(
    "falls back to the start page for %s",
    (path) => {
      expect(getSafePath(path)).toBe("/");
    },
  );
});
