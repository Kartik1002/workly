import { expect, it } from "vitest";

import { parseSkills } from "../src/lib/skills";

it("trims skills and drops blanks and duplicates", () => {
  expect(parseSkills(" React, TypeScript,, react ")).toEqual(["React", "TypeScript"]);
});
