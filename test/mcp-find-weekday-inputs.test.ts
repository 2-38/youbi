import { describe, expect, it } from "vitest";
import app from "../src/index.js";

async function callFindWeekday(args: Record<string, unknown>) {
  const res = await app.request("/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: "find_weekday", arguments: args },
    }),
  });
  const body = (await res.json()) as {
    result: { isError: boolean; content: Array<{ text: string }> };
  };
  return {
    isError: body.result.isError,
    data: JSON.parse(body.result.content[0]!.text) as Record<string, unknown>,
  };
}

describe("MCP find_weekday schema and REST input parity", () => {
  it("accepts string integer nth values, case-insensitive/trimmed last, and full-width digits", async () => {
    const thirdFri = await callFindWeekday({ year: 2026, month: 12, weekday: "金", nth: "3" });
    expect(thirdFri.isError).toBe(false);
    expect(thirdFri.data).toMatchObject({ mode: "nth", found: true, result: { date: "2026-12-18" } });

    const negLast = await callFindWeekday({ year: 2026, month: 12, weekday: "金", nth: "-1" });
    expect(negLast.isError).toBe(false);
    expect(negLast.data).toMatchObject({ mode: "nth", found: true, result: { date: "2026-12-25" } });

    const upperLast = await callFindWeekday({ year: 2026, month: 12, weekday: "金", nth: " LAST " });
    expect(upperLast.isError).toBe(false);
    expect(upperLast.data).toMatchObject({ mode: "nth", found: true, result: { date: "2026-12-25" } });

    const fullWidth = await callFindWeekday({ year: 2026, month: 12, weekday: "金", nth: "３" });
    expect(fullWidth.isError).toBe(false);
    expect(fullWidth.data).toMatchObject({ mode: "nth", found: true, result: { date: "2026-12-18" } });

    // Invalid nth strings must still fail cleanly.
    for (const badNth of ["", "1.5", "abc", "0", "6"]) {
      const bad = await callFindWeekday({ year: 2026, month: 12, weekday: "金", nth: badNth });
      expect(bad.isError).toBe(true);
    }
  });

  it("normalizes direction casing/whitespace and treats null/empty optional mutually-exclusive fields as omitted", async () => {
    const upperDir = await callFindWeekday({
      weekday: "火",
      from: "2026-12-11",
      direction: " NEXT ",
    });
    expect(upperDir.isError).toBe(false);
    expect(upperDir.data).toMatchObject({ mode: "relative", offsetDays: 4, result: { date: "2026-12-15" } });

    const emptyFrom = await callFindWeekday({ weekday: "火", from: "" });
    expect(emptyFrom.isError).toBe(false);
    expect(emptyFrom.data).toMatchObject({ mode: "relative", found: true });

    const monthlyWithNullFrom = await callFindWeekday({
      year: 2026,
      month: 12,
      weekday: "火",
      from: null,
      nth: null,
    });
    expect(monthlyWithNullFrom.isError).toBe(false);
    expect(monthlyWithNullFrom.data).toMatchObject({ mode: "month_all", count: 5 });

    const relativeWithNullYearMonth = await callFindWeekday({
      weekday: "火",
      from: "2026-12-11",
      direction: "prev",
      year: null,
      month: null,
    });
    expect(relativeWithNullYearMonth.isError).toBe(false);
    expect(relativeWithNullYearMonth.data).toMatchObject({ mode: "relative", result: { date: "2026-12-08" } });
  });
});
