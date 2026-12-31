// Tests mentions in comments and the first check of files.

import { describe, expect, it } from "vitest";

import { checkFile, formatFileSize } from "@/lib/files";
import { findMentionQuery, matchPeople, splitMentions } from "@/lib/mentions";

const ann = { id: "1", name: "Ann" };
const annLee = { id: "2", name: "Ann Lee" };

describe("mentions", () => {
  it("finds the name being typed, but not an email address", () => {
    expect(findMentionQuery("Hi @an", 6)).toEqual({ start: 3, query: "an" });
    expect(findMentionQuery("@", 1)).toEqual({ start: 0, query: "" });
    expect(findMentionQuery("Hi @an there", 6)).toEqual({ start: 3, query: "an" });
    expect(findMentionQuery("mail me@work", 12)).toBeNull();
    expect(findMentionQuery("@ann\nnext", 9)).toBeNull();
  });

  it("matches the start of each part of a name", () => {
    expect(matchPeople([ann, annLee], "ann l")).toEqual([annLee]);
    expect(matchPeople([ann, annLee], "LEE")).toEqual([annLee]);
    expect(matchPeople([ann, annLee], "nn")).toEqual([]);
  });

  it("highlights only real mentions, and prefers the longer name", () => {
    expect(splitMentions("Hi @Ann Lee and @Ann, not @Bob", [ann, annLee])).toEqual([
      { text: "Hi " },
      { text: "@Ann Lee", mention: annLee },
      { text: " and " },
      { text: "@Ann", mention: ann },
      { text: ", not @Bob" },
    ]);
  });
});

describe("files", () => {
  it("writes sizes for people", () => {
    expect([0, 900, 1536, 10 * 1024 * 1024, 250 * 1024].map(formatFileSize)).toEqual(["0 B", "900 B", "1.5 KB", "10.0 MB", "250 KB"]);
  });

  it("explains a refusal before uploading", () => {
    expect(checkFile({ name: "plan.PDF", size: 10 })).toBeNull();
    expect(checkFile({ name: "setup.exe", size: 10 })).toMatch(/type/);
    expect(checkFile({ name: "a.txt", size: 0 })).toMatch(/empty/);
    expect(checkFile({ name: "a.txt", size: 11 * 1024 * 1024 })).toBe("The file is larger than 10.0 MB");
  });
});
