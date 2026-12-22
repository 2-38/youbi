import { describe, expect, it } from "vitest";
import { verifyText, verifyWeekdays } from "../src/calendar.js";

describe("multi-digit era years and unmatched year prefix guards in verification", () => {
  it("flags 3-digit post-end historical era years instead of falling back to defaultYear", () => {
    // 2026-01-01 is Thursday (木); without 3-digit era matching, 昭和100年1月1日(木) was stripped to 1月1日(木) and falsely passed!
    const res = verifyText("昭和100年1月1日(木)と平成100年1月1日(木)", 2026);
    expect(res.allValid).toBe(false);
    expect(res.checkedCount).toBe(2);
    expect(res.invalidCount).toBe(2);
    expect(res.results[0]?.match).toBe("昭和100年1月1日(木)");
    expect(res.results[0]?.date).toBe("2025-01-01");
    expect(res.results[0]?.valid).toBe(false);
    expect(res.results[0]?.corrected).toBeNull();
    expect(res.results[0]?.error).toContain("昭和");
    expect(res.results[0]?.error).toContain("1989-01-07");

    expect(res.results[1]?.match).toBe("平成100年1月1日(木)");
    expect(res.results[1]?.date).toBe("2088-01-01");
    expect(res.results[1]?.valid).toBe(false);
    expect(res.results[1]?.corrected).toBeNull();
    expect(res.results[1]?.error).toContain("平成");
    expect(res.results[1]?.error).toContain("2019-04-30");

    // Structured items must match the same era-end validation for 3-digit era years.
    const structured = verifyWeekdays([
      { date: "昭和100年1月1日", expectedWeekday: "水" },
      { date: "令和100年5月1日", expectedWeekday: "月" },
    ]);
    expect(structured.results[0]?.valid).toBe(false);
    expect(structured.results[0]?.error).toContain("昭和");
    // 令和100年5月1日 = 2118-05-01 = Sunday (日)
    expect(structured.results[1]?.date).toBe("2118-05-01");
    expect(structured.results[1]?.actualWeekdayJa).toBe("日");
    expect(structured.results[1]?.valid).toBe(false);
    expect(structured.results[1]?.corrected).toBe("令和100年5月1日(日)");
  });

  it("verifies and corrects valid 3-digit Reiwa dates in free text", () => {
    const res = verifyText("令和100年5月1日(月)に記念式典", 2026);
    expect(res.checkedCount).toBe(1);
    expect(res.allValid).toBe(false);
    expect(res.results[0]?.date).toBe("2118-05-01");
    expect(res.results[0]?.actualWeekdayJa).toBe("日");
    expect(res.correctedText).toBe("令和100年5月1日(日)に記念式典");
  });

  it("does not silently strip unmatched year prefixes and validate under defaultYear", () => {
    // 2026-12-14 is Monday (月), whereas 2025-12-14 is Sunday (日).
    // Mixed-separator or malformed-year tokens must not fall back to 12/14(月) in 2026.
    for (const sample of [
      "2025-12/14(月)",
      "2025/12-14(月)",
      "2025.12-14(月)",
      "2025年12/14(月)",
      "999年12月14日(月)",
      "10000年12月14日(月)",
      "12345-12-14(月)",
    ]) {
      const res = verifyText(sample, 2026);
      expect(res.checkedCount, sample).toBe(0);
    }
  });

  it("preserves legitimate Japanese year words and date ranges using defaultYear", () => {
    const res = verifyText("今年12月14日(火)と来年12/14(火)、さらに12/14-12/15(水)", 2026);
    expect(res.checkedCount).toBe(3);
    expect(res.invalidCount).toBe(3);
    expect(res.results.map((r) => r.date)).toEqual(["2026-12-14", "2026-12-14", "2026-12-15"]);
    expect(res.correctedText).toBe("今年12月14日(月)と来年12/14(月)、さらに12/14-12/15(火)");
  });
});
