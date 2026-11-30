import { describe, expect, it } from "vitest";
import { registrationCodeMatches } from "./registration-code";

describe("registrationCodeMatches", () => {
  it("accepts the exact code", () => {
    expect(registrationCodeMatches("fyzio-2026", "fyzio-2026")).toBe(true);
  });

  it("ignores surrounding whitespace and a trailing newline in the configured code", () => {
    expect(registrationCodeMatches("fyzio-2026", "fyzio-2026\n")).toBe(true);
    expect(registrationCodeMatches(" fyzio-2026 ", "  fyzio-2026\r\n")).toBe(true);
  });

  it("rejects a different code", () => {
    expect(registrationCodeMatches("fyzio-2025", "fyzio-2026")).toBe(false);
  });

  it("is case sensitive", () => {
    expect(registrationCodeMatches("FYZIO-2026", "fyzio-2026")).toBe(false);
  });

  it("throws when the code is missing or blank", () => {
    expect(() => registrationCodeMatches("x", undefined)).toThrow();
    expect(() => registrationCodeMatches("x", " \n")).toThrow();
  });
});
