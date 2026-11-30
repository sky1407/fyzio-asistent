import { describe, expect, it } from "vitest";
import { CSV_MAX_ROWS, parseCsv, parsePatientsCsv, patientKey, toPatientsCsv } from "./csv";
import type { Patient } from "./model";

describe("parseCsv", () => {
  it("handles semicolons, quotes, escaped quotes, newlines in cells and a BOM", () => {
    const text = '﻿Meno;Poznámky\r\nJana;"Bolí ju ""krk"";\npo práci"\r\n\r\nPeter;\n';
    expect(parseCsv(text)).toEqual([
      ["Meno", "Poznámky"],
      ["Jana", 'Bolí ju "krk";\npo práci'],
      ["Peter", ""],
    ]);
  });

  it("detects comma and tab delimiters", () => {
    expect(parseCsv("a,b\n1,2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
    expect(parseCsv("a\tb\n1\t2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });
});

describe("parsePatientsCsv", () => {
  it("maps Slovak headers and values, including labels and diacritics-free headers", () => {
    const text = [
      "Meno;Priezvisko;Rok narodenia;Pohlavie;Vyska (cm);Váha (kg);Typ práce;Pohybová aktivita;Neznámy",
      "Jana;Nováková;1985;žena;168,5;62;Sedavá;stredna;x",
    ].join("\n");
    const result = parsePatientsCsv(text);
    expect(result.errors).toEqual([]);
    expect(result.ignoredColumns).toEqual(["Neznámy"]);
    expect(result.rows[0]).toMatchObject({
      line: 2,
      input: {
        first_name: "Jana",
        last_name: "Nováková",
        birth_year: 1985,
        sex: "F",
        height_cm: 168.5,
        weight_kg: 62,
        work_type: "sedava",
        activity_level: "stredna",
      },
    });
  });

  it("reports invalid rows with their line number and column", () => {
    const result = parsePatientsCsv("Meno;Priezvisko;Rok narodenia\nJana;;1985\nPeter;Kováč;abc");
    expect(result.rows).toHaveLength(0);
    expect(result.errors).toEqual([
      { line: 2, message: "Priezvisko: Zadajte priezvisko." },
      { line: 3, message: "Rok narodenia: Zadajte rok narodenia, napr. 1980." },
    ]);
  });

  it("requires the name columns and limits the row count", () => {
    expect(parsePatientsCsv("Meno;Vek\nJana;40").errors[0].message).toContain("Meno a Priezvisko");
    const many = ["Meno;Priezvisko", ...Array.from({ length: CSV_MAX_ROWS + 1 }, (_, i) => `A${i};B`)].join("\n");
    expect(parsePatientsCsv(many).errors[0].message).toContain("príliš veľa");
  });
});

describe("toPatientsCsv", () => {
  const patient: Patient = {
    id: "11111111-2222-4333-8444-555555555555",
    first_name: "Jana",
    last_name: "Nováková",
    birth_year: 1985,
    sex: "F",
    height_cm: 168.5,
    weight_kg: null,
    occupation: "=HYPERLINK()",
    work_type: "sedava",
    activity_level: null,
    diagnoses: 'Bolesť "krku"; chrbta',
    limitations: "",
    goals: "",
    notes: "",
  };

  it("round-trips through the parser and neutralises spreadsheet formulas", () => {
    const csv = toPatientsCsv([patient]);
    expect(csv.startsWith("﻿Meno;Priezvisko")).toBe(true);
    expect(csv).toContain(";'=HYPERLINK();");
    const parsed = parsePatientsCsv(csv);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0].input).toMatchObject({
      first_name: "Jana",
      height_cm: 168.5,
      weight_kg: null,
      occupation: "=HYPERLINK()",
      diagnoses: 'Bolesť "krku"; chrbta',
    });
  });

  it("builds a duplicate key independent of case and diacritics", () => {
    expect(patientKey({ first_name: "Jána", last_name: "NOVÁKOVÁ", birth_year: 1985 })).toBe(
      patientKey({ first_name: "jana", last_name: "novakova", birth_year: 1985 }),
    );
  });
});
