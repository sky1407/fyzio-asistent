import { describe, expect, it } from "vitest";
import { AGENT_TOOLS, TOOL_RESULT_LIMIT, formatToolResult, parseArguments, parseToolCall, toolsFor } from "./tools";

describe("toolsFor", () => {
  it("hides patient plans when the conversation has no patient", () => {
    expect(toolsFor(false).map((tool) => tool.name)).not.toContain("get_patient_plans");
    expect(toolsFor(true)).toEqual(AGENT_TOOLS);
  });
});

describe("parseToolCall", () => {
  it("accepts a valid search and trims the query", () => {
    expect(parseToolCall({ id: "1", name: "search_exercises", args: { query: "  driek " } })).toEqual({
      name: "search_exercises",
      args: { query: "driek" },
    });
  });

  it("rejects unknown tools and invalid arguments", () => {
    expect(parseToolCall({ id: "1", name: "delete_all", args: {} })).toHaveProperty("error");
    expect(parseToolCall({ id: "1", name: "search_exercises", args: { query: "" } })).toHaveProperty("error");
    expect(parseToolCall({ id: "1", name: "search_exercises", args: null })).toHaveProperty("error");
  });

  it("treats missing arguments of parameterless tools as empty", () => {
    expect(parseToolCall({ id: "1", name: "get_patient_plans", args: undefined })).toEqual({
      name: "get_patient_plans",
      args: {},
    });
  });
});

describe("parseArguments", () => {
  it("parses JSON, maps empty input to an empty object and malformed input to null", () => {
    expect(parseArguments('{"query":"rameno"}')).toEqual({ query: "rameno" });
    expect(parseArguments("  ")).toEqual({});
    expect(parseArguments("{nie")).toBeNull();
  });
});

describe("formatToolResult", () => {
  it("serializes short results unchanged and truncates long ones", () => {
    expect(formatToolResult({ ok: true })).toBe('{"ok":true}');
    const long = formatToolResult({ text: "x".repeat(TOOL_RESULT_LIMIT * 2) });
    expect(long.length).toBeLessThan(TOOL_RESULT_LIMIT + 20);
    expect(long.endsWith("…(skrátené)")).toBe(true);
  });
});
