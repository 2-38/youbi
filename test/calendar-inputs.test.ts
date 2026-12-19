import { expect, it } from "vitest";
import { parseWeekday, verifyText, verifyWeekdays } from "../src/calendar.js";

it("accept dotted English weekday abbreviations", () => {
  expect(parseWeekday("（Ｍｏｎ．）")).toBe(1);
  expect(parseWeekday("Thurs.")).toBe(4);
  expect(parseWeekday("1.")).toBeNull();
  expect(parseWeekday("Mon..")).toBeNull();
});

it("checks and corrects dotted abbreviations in text and structured items", () => {
  expect(verifyText("2026-12-14(Tue.)").correctedText).toBe("2026-12-14(Mon.)");
  const check = verifyWeekdays(["2026-12-14(Mon.)", { date: "2026-12-14", expectedWeekday: "Thurs." }]);
  expect(check.results[0]?.valid).toBe(true);
  expect(check.results[1]?.corrected).toBe("2026-12-14(Mon.)");
});
