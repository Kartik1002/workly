// Tests the messages after a Google or GitHub sign-in.

import { OAUTH_ERRORS } from "@workly/shared";
import { describe, expect, it } from "vitest";

import { readOAuthResult } from "../src/lib/oauth-result";

const read = (query: string) => readOAuthResult(new URLSearchParams(query));

describe("readOAuthResult", () => {
  it.each(OAUTH_ERRORS)("has words for %s", (error) => {
    expect(read(`error=${error}&provider=github`)?.message).toBeTruthy();
  });

  it("tells a cancellation from an error and names the provider", () => {
    expect(read("error=cancelled&provider=google")).toEqual({ isCancelled: true, message: "You cancelled signing in with Google." });
    expect(read("error=failed&provider=github")).toMatchObject({ isCancelled: false });
  });

  it("never repeats text from the address", () => {
    expect(read("error=<b>Call+this+number</b>")).toBeNull();
    expect(read("error=failed&provider=Evil+Corp")?.message).not.toContain("Evil");
    expect(read("")).toBeNull();
  });
});
