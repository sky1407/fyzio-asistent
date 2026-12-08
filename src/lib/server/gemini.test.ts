import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { createSsePartParser, createSseTextParser, toolDeclarations } = await import("./gemini");

function event(parts: object[]): string {
  return `data: ${JSON.stringify({ candidates: [{ content: { parts } }] })}\r\n\r\n`;
}

describe("createSseTextParser", () => {
  it("joins an event split across several network chunks", () => {
    const parse = createSseTextParser();
    const raw = event([{ text: "Ahoj, " }]) + event([{ text: "svet" }]);
    const cut = raw.indexOf("svet") - 3;
    expect([...parse(raw.slice(0, cut)), ...parse(raw.slice(cut))]).toEqual(["Ahoj, ", "svet"]);
  });

  it("skips thought parts, empty parts and malformed lines", () => {
    const parse = createSseTextParser();
    const raw = event([{ text: "skryté", thought: true }, { text: "" }, { thoughtSignature: "x" }]) + "data: {nie json\n\n" + event([{ text: "OK" }]);
    expect(parse(raw)).toEqual(["OK"]);
  });

  it("waits for the end of a line before parsing", () => {
    const parse = createSseTextParser();
    const raw = event([{ text: "celé" }]);
    expect(parse(raw.slice(0, 20))).toEqual([]);
    expect(parse(raw.slice(20))).toEqual(["celé"]);
  });
});

describe("function calls", () => {
  it("keeps the raw part with its thought signature and leaves it out of the text", () => {
    const call = { functionCall: { name: "search_exercises", args: { query: "driek" } }, thoughtSignature: "sig" };
    const raw = event([{ text: "Hľadám…" }]) + event([call]);
    expect(createSseTextParser()(raw)).toEqual(["Hľadám…"]);
    const parts = createSsePartParser()(raw);
    expect(parts[1].functionCall).toEqual({ name: "search_exercises", args: { query: "driek" } });
    expect(parts[1].raw).toEqual(call);
  });

  it("declares tools only for an agent and can switch calls off", () => {
    expect(toolDeclarations(null, true)).toEqual({});
    const tools = [{ name: "get_patient_plans" as const, description: "x", parameters: { type: "object" as const, properties: {}, required: [] } }];
    const declared = toolDeclarations({ tools, execute: async () => "" }, false);
    expect(declared).toMatchObject({
      tools: [{ functionDeclarations: [{ name: "get_patient_plans", parametersJsonSchema: tools[0].parameters }] }],
      toolConfig: { functionCallingConfig: { mode: "NONE" } },
    });
  });
});
