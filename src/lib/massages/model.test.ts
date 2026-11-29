import { describe, expect, it } from "vitest";
import { MassageInputSchema, pressureLabel } from "./model";

describe("MassageInputSchema", () => {
  it("accepts a valid massage, trims text and orders areas", () => {
    expect(
      MassageInputSchema.parse({ name: " Bežná ", areas: ["chrbat", "ruky", "chrbat"], pressure: "4", notes: " " }),
    ).toEqual({ name: "Bežná", areas: ["ruky", "chrbat"], pressure: 4, notes: "" });
  });

  it("fills empty notes", () => {
    expect(MassageInputSchema.parse({ name: "A", areas: ["tvar"], pressure: 3 }).notes).toBe("");
  });

  it("rejects missing name, no areas and unknown areas", () => {
    expect(MassageInputSchema.safeParse({ name: " ", areas: ["tvar"], pressure: 3 }).success).toBe(false);
    expect(MassageInputSchema.safeParse({ name: "A", areas: [], pressure: 3 }).success).toBe(false);
    expect(MassageInputSchema.safeParse({ name: "A", areas: ["koleno"], pressure: 3 }).success).toBe(false);
  });

  it("accepts pressure only from 1 to 5 as whole numbers", () => {
    for (const pressure of ["1", "5"]) {
      expect(MassageInputSchema.safeParse({ name: "A", areas: ["nohy"], pressure }).success).toBe(true);
    }
    for (const pressure of ["0", "6", "2.5", "", "abc"]) {
      expect(MassageInputSchema.safeParse({ name: "A", areas: ["nohy"], pressure }).success).toBe(false);
    }
  });
});

describe("pressureLabel", () => {
  it("names the middle of the scale", () => {
    expect(pressureLabel(3)).toBe("Stredný");
    expect(pressureLabel(9)).toBe("");
  });
});
