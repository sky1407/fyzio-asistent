import "server-only";
import * as z from "zod";
import { patientKey } from "@/lib/patients/csv";
import { PATIENT_FIELDS, PatientSchema, type Patient, type PatientInput } from "@/lib/patients/model";
import { requireSession } from "./auth";
import { getSql } from "./db";

const COLUMNS = PATIENT_FIELDS.map((field) =>
  field === "height_cm" || field === "weight_kg" ? `${field}::float8 AS ${field}` : field,
).join(", ");

const PatientRows = z.array(PatientSchema);
const IdRows = z.array(z.object({ id: z.uuid() }));

function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export async function listPatients(search: string): Promise<Patient[]> {
  const userId = await requireSession();
  const sql = getSql();
  const term = search.trim().slice(0, 100);
  if (!term) {
    return PatientRows.parse(
      await sql.query(
        `SELECT id, ${COLUMNS} FROM patients WHERE user_id = $1 ORDER BY last_name, first_name LIMIT 500`,
        [userId],
      ),
    );
  }
  return PatientRows.parse(
    await sql.query(
      `SELECT id, ${COLUMNS} FROM patients
       WHERE user_id = $2
         AND unaccent(first_name || ' ' || last_name || ' ' || occupation || ' ' || diagnoses) ILIKE unaccent($1)
       ORDER BY last_name, first_name LIMIT 500`,
      [`%${escapeLike(term)}%`, userId],
    ),
  );
}

export async function getPatient(id: string): Promise<Patient | null> {
  const userId = await requireSession();
  if (!isUuid(id)) return null;
  const rows = PatientRows.parse(await getSql().query(`SELECT id, ${COLUMNS} FROM patients WHERE id = $1 AND user_id = $2`, [id, userId]));
  return rows[0] ?? null;
}

export async function createPatient(input: PatientInput): Promise<string> {
  const userId = await requireSession();
  const placeholders = PATIENT_FIELDS.map((_, index) => `$${index + 2}`).join(", ");
  const rows = IdRows.parse(
    await getSql().query(
      `INSERT INTO patients (user_id, ${PATIENT_FIELDS.join(", ")}) VALUES ($1, ${placeholders}) RETURNING id`,
      [userId, ...PATIENT_FIELDS.map((field) => input[field])],
    ),
  );
  return rows[0].id;
}

export async function updatePatient(id: string, input: PatientInput): Promise<boolean> {
  const userId = await requireSession();
  if (!isUuid(id)) return false;
  const assignments = PATIENT_FIELDS.map((field, index) => `${field} = $${index + 3}`).join(", ");
  const rows = IdRows.parse(
    await getSql().query(
      `UPDATE patients SET ${assignments}, updated_at = now() WHERE id = $1 AND user_id = $2 RETURNING id`,
      [id, userId, ...PATIENT_FIELDS.map((field) => input[field])],
    ),
  );
  return rows.length === 1;
}

export async function deletePatient(id: string): Promise<boolean> {
  const userId = await requireSession();
  if (!isUuid(id)) return false;
  const rows = IdRows.parse(await getSql().query("DELETE FROM patients WHERE id = $1 AND user_id = $2 RETURNING id", [id, userId]));
  return rows.length === 1;
}

export async function listAllPatients(): Promise<Patient[]> {
  const userId = await requireSession();
  return PatientRows.parse(
    await getSql().query(
      `SELECT id, ${COLUMNS} FROM patients WHERE user_id = $1 ORDER BY last_name, first_name`,
      [userId],
    ),
  );
}

export type ImportResult = { imported: number; skippedDuplicates: number };

export async function importPatients(inputs: PatientInput[]): Promise<ImportResult> {
  const userId = await requireSession();
  const sql = getSql();
  const existing = z
    .array(z.object({ first_name: z.string(), last_name: z.string(), birth_year: z.number().nullable() }))
    .parse(await sql.query("SELECT first_name, last_name, birth_year FROM patients WHERE user_id = $1", [userId]));
  const seen = new Set(existing.map(patientKey));
  const fresh = inputs.filter((input) => {
    const key = patientKey(input);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const placeholders = PATIENT_FIELDS.map((_, index) => `$${index + 2}`).join(", ");
  const statement = `INSERT INTO patients (user_id, ${PATIENT_FIELDS.join(", ")}) VALUES ($1, ${placeholders})`;
  for (let start = 0; start < fresh.length; start += 200) {
    const batch = fresh.slice(start, start + 200);
    await sql.transaction(
      batch.map((input) => sql.query(statement, [userId, ...PATIENT_FIELDS.map((field) => input[field])])),
    );
  }
  return { imported: fresh.length, skippedDuplicates: inputs.length - fresh.length };
}
