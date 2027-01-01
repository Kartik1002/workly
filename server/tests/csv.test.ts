// Tests that CSV files survive special characters and never contain a live formula.

import { expect, it } from "vitest";

import { toCsv } from "../src/utils/csv.js";

const lines = (rows: Parameters<typeof toCsv>[1]) => toCsv(["A"], rows).slice(1).split("\r\n").slice(1, -1);

it("starts with the mark for UTF-8 and a header", () => {
  expect(toCsv(["Name", "Hours"], [["Zoë", 1.5]])).toBe("\uFEFFName,Hours\r\nZoë,1.5\r\n");
});

it("quotes commas, quotation marks and line breaks", () => {
  expect(lines([["a,b", 'say "hi"', "", null, 0]])).toEqual(['"a,b","say ""hi""",,,0']);
  expect(toCsv(["A"], [["two\nlines"]])).toContain('"two\nlines"');
});

it.each(["=1+1", "+1", "-1", "@SUM(A1)", "\t=1", "  =1", '=HYPERLINK("https://evil.test","x")'])("turns %j into plain text", (text) => {
  expect(lines([[text]])[0]).toMatch(/^"?'/);
});

it("leaves numbers below zero alone", () => {
  expect(lines([[-5, "ATL-1 a=b"]])).toEqual(["-5,ATL-1 a=b"]);
});
