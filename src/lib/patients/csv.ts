import {
  ACTIVITY_LEVELS,
  PatientInputSchema,
  SEXES,
  WORK_TYPES,
  type Patient,
  type PatientInput,
} from "./model";

export const CSV_MAX_BYTES = 900 * 1024;
export const CSV_MAX_ROWS = 2000;

type Field = keyof PatientInput;

export const CSV_COLUMNS: { field: Field; header: string }[] = [
  { field: "first_name", header: "Meno" },
  { field: "last_name", header: "Priezvisko" },
  { field: "birth_year", header: "Rok narodenia" },
  { field: "sex", header: "Pohlavie" },
  { field: "height_cm", header: "Výška (cm)" },
  { field: "weight_kg", header: "Váha (kg)" },
  { field: "occupation", header: "Zamestnanie" },
  { field: "work_type", header: "Typ práce" },
  { field: "activity_level", header: "Pohybová aktivita" },
  { field: "diagnoses", header: "Diagnózy" },
  { field: "limitations", header: "Obmedzenia" },
  { field: "goals", header: "Ciele" },
  { field: "notes", header: "Poznámky" },
];

export type CsvRow = { line: number; input: PatientInput };
export type CsvError = { line: number; message: string };
export type CsvParseResult = { rows: CsvRow[]; errors: CsvError[]; ignoredColumns: string[] };

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

const HEADER_LOOKUP = new Map<string, Field>(
  CSV_COLUMNS.flatMap(({ field, header }) => [
    [normalize(header), field],
    [normalize(field), field],
  ]),
);

function detectDelimiter(firstLine: string): string {
  const counts = [";", ",", "\t"].map((delimiter) => ({ delimiter, count: firstLine.split(delimiter).length }));
  return counts.reduce((best, current) => (current.count > best.count ? current : best)).delimiter;
}

export function parseCsv(text: string): string[][] {
  const source = text.replace(/^﻿/, "");
  const delimiter = detectDelimiter(source.split(/\r?\n/, 1)[0] ?? "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"' && cell === "") {
      quoted = true;
    } else if (char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((value) => value.trim() !== ""));
}

function matchChoice<T extends Record<string, string>>(values: T, raw: string): string {
  const wanted = normalize(raw);
  if (!wanted) return "";
  for (const [key, label] of Object.entries(values)) {
    if (normalize(key) === wanted || normalize(label).startsWith(wanted)) return key;
  }
  return raw;
}

function mapSex(raw: string): string {
  const wanted = normalize(raw);
  if (["f", "z", "zena", "zensky"].includes(wanted)) return "F";
  if (["m", "muz", "muzsky"].includes(wanted)) return "M";
  return matchChoice(SEXES, raw);
}

function toRawInput(cells: string[], fields: (Field | null)[]): Record<string, string> {
  const values: Record<string, string> = {};
  fields.forEach((field, index) => {
    if (!field) return;
    const raw = (cells[index] ?? "").trim().replace(/^'(?=[=+\-@])/, "");
    if (field === "sex") values[field] = mapSex(raw);
    else if (field === "work_type") values[field] = matchChoice(WORK_TYPES, raw);
    else if (field === "activity_level") values[field] = matchChoice(ACTIVITY_LEVELS, raw);
    else values[field] = raw;
  });
  return values;
}

export function parsePatientsCsv(text: string): CsvParseResult {
  if (new TextEncoder().encode(text).length > CSV_MAX_BYTES) {
    return { rows: [], errors: [{ line: 0, message: "Súbor je príliš veľký (maximum 900 kB)." }], ignoredColumns: [] };
  }
  const [header, ...body] = parseCsv(text);
  if (!header) return { rows: [], errors: [{ line: 0, message: "Súbor je prázdny." }], ignoredColumns: [] };

  const fields = header.map((name) => HEADER_LOOKUP.get(normalize(name)) ?? null);
  const ignoredColumns = header.filter((_, index) => fields[index] === null).map((name) => name.trim());
  if (!fields.includes("first_name") || !fields.includes("last_name")) {
    return {
      rows: [],
      errors: [{ line: 1, message: "Chýbajú stĺpce Meno a Priezvisko. Použite vzorový súbor." }],
      ignoredColumns,
    };
  }
  if (body.length > CSV_MAX_ROWS) {
    return {
      rows: [],
      errors: [{ line: 0, message: `Súbor má príliš veľa riadkov (maximum ${CSV_MAX_ROWS}).` }],
      ignoredColumns,
    };
  }

  const rows: CsvRow[] = [];
  const errors: CsvError[] = [];
  body.forEach((cells, index) => {
    const line = index + 2;
    const parsed = PatientInputSchema.safeParse(toRawInput(cells, fields));
    if (parsed.success) {
      rows.push({ line, input: parsed.data });
    } else {
      const issue = parsed.error.issues[0];
      const column = CSV_COLUMNS.find(({ field }) => field === issue?.path[0])?.header;
      errors.push({ line, message: `${column ? `${column}: ` : ""}${issue?.message ?? "Neplatné údaje."}` });
    }
  });
  return { rows, errors, ignoredColumns };
}

export function patientKey(input: Pick<PatientInput, "first_name" | "last_name" | "birth_year">): string {
  return `${normalize(input.first_name)}|${normalize(input.last_name)}|${input.birth_year ?? ""}`;
}

function escapeCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toPatientsCsv(patients: Patient[]): string {
  const lines = [CSV_COLUMNS.map(({ header }) => header).join(";")];
  for (const patient of patients) {
    lines.push(
      CSV_COLUMNS.map(({ field }) => {
        const value = patient[field];
        return escapeCell(value === null ? "" : String(value));
      }).join(";"),
    );
  }
  return `﻿${lines.join("\r\n")}\r\n`;
}
