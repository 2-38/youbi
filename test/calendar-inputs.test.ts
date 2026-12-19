import { expect, it } from "vitest";
import { parseWeekday } from "../src/calendar.js";

it("accept dotted English weekday abbreviations", () => {
  expect(parseWeekday("（Ｍｏｎ．）")).toBe(1);
  expect(parseWeekday("Thurs.")).toBe(4);
  expect(parseWeekday("1.")).toBeNull();
  expect(parseWeekday("Mon..")).toBeNull();
});
