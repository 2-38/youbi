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
    // Mixed-separator, abbreviated-era, kanji-era, or malformed-year tokens must not fall back to 12/14(月) in 2026.
    for (const sample of [
      "2025-12/14(月)",
      "2025/12-14(月)",
      "2025.12-14(月)",
      "2025年12/14(月)",
      "2025年 12/14(月)",
      "999年12月14日(月)",
      "今年は999年12月14日(月)",
      "西暦999年 12月14日(月)",
      "10000年12月14日(月)",
      "12345-12-14(月)",
      "999-12-14(月)",
      "999/12/14(月)",
      "25/12/14(月)",
      "25-12-14(月)",
      "R7/12/14(月)",
      "R7-12-14(月)",
      "R7年12月14日(月)",
      "Ｒ７／１２／１４（月）",
      "令和元年12/14(月)",
      "令和八年12月14日(月)",
      "令和八年 12月14日(月)",
      "令和八年12/14(月)",
    ]) {
      const res = verifyText(sample, 2026);
      expect(res.checkedCount, sample).toBe(0);
    }
  });

  it("preserves legitimate Japanese year words, period phrases, and date ranges using defaultYear", () => {
    const res = verifyText("今年12月14日(火)と来年12/14(火)、さらに12/14-12/15(水)", 2026);
    expect(res.checkedCount).toBe(3);
    expect(res.invalidCount).toBe(3);
    expect(res.results.map((r) => r.date)).toEqual(["2026-12-14", "2026-12-14", "2026-12-15"]);
    expect(res.correctedText).toBe("今年12月14日(月)と来年12/14(月)、さらに12/14-12/15(火)");

    for (const [sample, expectedCorrected] of [
      ["創業100年 12月14日(火)", "創業100年 12月14日(月)"],
      ["創業100年 12/14(火)", "創業100年 12/14(月)"],
      ["創業100年12月14日(火)", "創業100年12月14日(月)"],
      ["設立50年 12月14日(火)", "設立50年 12月14日(月)"],
      ["3年 12/14(火)", "3年 12/14(月)"],
      ["2026/12/14-12/15(水)", "2026/12/14-12/15(火)"],
    ] as const) {
      const periodRes = verifyText(sample, 2026);
      expect(periodRes.checkedCount, sample).toBe(1);
      expect(periodRes.allValid, sample).toBe(false);
      expect(periodRes.correctedText, sample).toBe(expectedCorrected);
    }
  });

  it("keeps year-prefix guards effective when the prefix is far from the start of a long text", () => {
    const filler = "あ".repeat(500);
    for (const guarded of ["R7/12/14(月)", "999-12-14(月)", "令和八年12月14日(月)", "西暦999年 12月14日(月)"]) {
      const res = verifyText(`${filler}${guarded}`, 2026);
      expect(res.checkedCount, guarded).toBe(0);
    }
    const period = verifyText(`${filler}創業100年 12月14日(火)`, 2026);
    expect(period.checkedCount).toBe(1);
    expect(period.correctedText).toBe(`${filler}創業100年 12月14日(月)`);
  });

  it("verifies many yearless dates in linear time instead of rescanning the whole prefix", () => {
    const repeats = 8000;
    const started = performance.now();
    const res = verifyText("12/14(月) ".repeat(repeats), 2026);
    const elapsedMs = performance.now() - started;
    expect(res.checkedCount).toBe(repeats);
    expect(res.allValid).toBe(true);
    // Rescanning the full prefix for every date took ~6s here; the bounded window takes tens of ms.
    expect(elapsedMs).toBeLessThan(1000);
  });

  it("keeps adjacent year prefixes separated by a long whitespace gap", () => {
    for (const sample of [
      `10000年${" ".repeat(200)}12月14日(火)`,
      `10000年${" ".repeat(200)}12/14(火)`,
      `令和八年${"\n".repeat(100)}12月14日(月)`,
    ]) {
      expect(verifyText(sample, 2026).checkedCount, sample.slice(0, 12)).toBe(0);
    }
    // A long gap after an ordinary word must not hide an independent date.
    const independent = verifyText(`創業100年${" ".repeat(200)}12月14日(火)`, 2026);
    expect(independent.checkedCount).toBe(1);
  });
});
