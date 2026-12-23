import { describe, expect, it } from "vitest";
import app from "../src/index.js";
import {
  CalendarError,
  MAX_VERIFY_ITEMS,
  MAX_VERIFY_TEXT_CHARS,
  verifyCombined,
  verifyText,
  verifyWeekdays,
} from "../src/calendar.js";

const SAMPLE = "12/14(月) ";

function textOfLength(length: number): string {
  return SAMPLE.repeat(Math.ceil(length / SAMPLE.length)).slice(0, length);
}

describe("verification input size limits", () => {
  it("accepts text and items exactly at the limits", () => {
    const text = textOfLength(MAX_VERIFY_TEXT_CHARS);
    expect(text.length).toBe(MAX_VERIFY_TEXT_CHARS);
    expect(verifyText(text, 2026).allValid).toBe(true);

    const items = Array.from({ length: MAX_VERIFY_ITEMS }, () => "2026-12-14(月)");
    const res = verifyWeekdays(items, 2026);
    expect(res.checkedCount).toBe(MAX_VERIFY_ITEMS);
    expect(res.allValid).toBe(true);
  });

  it("rejects oversized text and items with an INPUT_TOO_LARGE CalendarError", () => {
    const tooLongText = textOfLength(MAX_VERIFY_TEXT_CHARS + 1);
    expect(() => verifyText(tooLongText, 2026)).toThrowError(CalendarError);
    expect(() => verifyCombined({ text: tooLongText })).toThrowError(/Text too large/);

    const tooManyItems = Array.from({ length: MAX_VERIFY_ITEMS + 1 }, () => "2026-12-14(月)");
    try {
      verifyWeekdays(tooManyItems, 2026);
      expect.unreachable("verifyWeekdays should reject too many items");
    } catch (err) {
      expect(err).toBeInstanceOf(CalendarError);
      expect((err as CalendarError).code).toBe("INPUT_TOO_LARGE");
      expect((err as CalendarError).status).toBe(400);
      expect((err as CalendarError).message).toContain("Too many items");
    }
  });

  it("bounds the total characters across items, not only their count", () => {
    const huge = `2026-12-14(月)${"あ".repeat(MAX_VERIFY_TEXT_CHARS)}`;
    expect(() => verifyWeekdays([huge], 2026)).toThrowError(/Items too large/);
    expect(() =>
      verifyWeekdays([{ date: "2026-12-14", expectedWeekday: "月".repeat(MAX_VERIFY_TEXT_CHARS + 1) }], 2026),
    ).toThrowError(/Items too large/);
    expect(verifyWeekdays([{ date: "2026-12-14", expectedWeekday: "月" }], 2026).allValid).toBe(true);
  });

  it("returns HTTP 400 INPUT_TOO_LARGE from POST /v1/verify and GET /v1/verify", async () => {
    const postText = await app.request("/v1/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: textOfLength(MAX_VERIFY_TEXT_CHARS + 1) }),
    });
    expect(postText.status).toBe(400);
    expect(await postText.json()).toMatchObject({ code: "INPUT_TOO_LARGE" });

    const postItems = await app.request("/v1/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: Array.from({ length: MAX_VERIFY_ITEMS + 1 }, () => "2026-12-14(月)") }),
    });
    expect(postItems.status).toBe(400);
    expect(await postItems.json()).toMatchObject({ code: "INPUT_TOO_LARGE" });

    const getText = await app.request(`/v1/verify?text=${encodeURIComponent(textOfLength(MAX_VERIFY_TEXT_CHARS + 1))}`);
    expect(getText.status).toBe(400);
    expect(await getText.json()).toMatchObject({ code: "INPUT_TOO_LARGE" });

    const ok = await app.request("/v1/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: textOfLength(MAX_VERIFY_TEXT_CHARS) }),
    });
    expect(ok.status).toBe(200);
  });

  it("surfaces INPUT_TOO_LARGE as an MCP tool error for verify_weekdays", async () => {
    const res = await app.request("/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "verify_weekdays",
          arguments: { text: textOfLength(MAX_VERIFY_TEXT_CHARS + 1) },
        },
      }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { result: { isError: boolean; content: { text: string }[] } };
    expect(body.result.isError).toBe(true);
    expect(body.result.content[0]!.text).toContain("INPUT_TOO_LARGE");
    expect(body.result.content[0]!.text).toContain("Text too large");
  });
});
