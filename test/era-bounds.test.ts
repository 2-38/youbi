import { describe, expect, it } from "vitest";
import { verifyText, verifyWeekdays } from "../src/calendar.js";

describe("Japanese era end boundaries in verification", () => {
  it("flags dates after the end of historical eras in free text while allowing final valid days", () => {
    const res = verifyText(
      "平成31年4月30日(火)と平成31年5月1日(水)と昭和64年1月7日(土)と昭和64年1月8日(日)",
      2026,
    );
    expect(res.checkedCount).toBe(4);
    expect(res.invalidCount).toBe(2);
    expect(res.results.map((r) => r.valid)).toEqual([true, false, true, false]);
    expect(res.results[1]?.corrected).toBeNull();
    expect(res.results[1]?.error).toContain("平成");
    expect(res.results[1]?.error).toContain("2019-04-30");
    expect(res.results[3]?.corrected).toBeNull();
    expect(res.results[3]?.error).toContain("昭和");
    expect(res.results[3]?.error).toContain("1989-01-07");
  });

  it("rejects post-end dates across Meiji, Taisho, Showa, and Heisei in structured items", () => {
    const res = verifyWeekdays([
      { date: "明治45年7月29日", expectedWeekday: "月" },
      { date: "明治45年7月30日", expectedWeekday: "火" },
      { date: "大正15年12月24日", expectedWeekday: "金" },
      { date: "大正15年12月25日", expectedWeekday: "土" },
      { date: "昭和64年1月8日", expectedWeekday: "日" },
      { date: "平成32年1月1日", expectedWeekday: "水" },
      { date: "令和8年12月14日", expectedWeekday: "月" },
    ]);

    expect(res.results.map((r) => r.valid)).toEqual([
      true,
      false,
      true,
      false,
      false,
      false,
      true,
    ]);
    expect(res.results[1]?.error).toContain("明治");
    expect(res.results[3]?.error).toContain("大正");
    expect(res.results[5]?.error).toContain("平成");
  });

  it("leaves post-end era dates uncorrected in correctedText even when weekday differs", () => {
    const input = "平成31年5月1日(木)と令和元年5月1日(木)";
    const res = verifyText(input, 2026);
    expect(res.checkedCount).toBe(2);
    expect(res.invalidCount).toBe(2);
    expect(res.results[0]?.valid).toBe(false);
    expect(res.results[0]?.corrected).toBeNull();
    expect(res.results[0]?.error).toContain("2019-04-30");
    expect(res.results[1]?.valid).toBe(false);
    expect(res.results[1]?.corrected).toBe("令和元年5月1日(水)");
    expect(res.correctedText).toBe("平成31年5月1日(木)と令和元年5月1日(水)");
  });
});
