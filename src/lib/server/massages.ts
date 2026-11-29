import "server-only";
import * as z from "zod";
import { MASSAGE_AREA_KEYS, type MassageInput } from "@/lib/massages/model";
import { requireSession } from "./auth";
import { getSql } from "./db";

const MassageSchema = z.object({
  id: z.uuid(),
  patient_id: z.uuid(),
  name: z.string(),
  areas: z.array(z.enum(MASSAGE_AREA_KEYS)),
  pressure: z.number().int(),
  notes: z.string(),
});
const IdRows = z.array(z.object({ id: z.uuid() }));

export type Massage = z.infer<typeof MassageSchema>;

const COLUMNS = "id, patient_id, name, areas, pressure, notes";

function areUuids(...values: string[]): boolean {
  return values.every((value) => z.uuid().safeParse(value).success);
}

export async function listMassages(patientId: string): Promise<Massage[]> {
  await requireSession();
  if (!areUuids(patientId)) return [];
  const rows = await getSql().query(
    `SELECT ${COLUMNS} FROM massages WHERE patient_id = $1 ORDER BY updated_at DESC LIMIT 100`,
    [patientId],
  );
  return z.array(MassageSchema).parse(rows);
}

export async function getMassage(patientId: string, massageId: string): Promise<Massage | null> {
  await requireSession();
  if (!areUuids(patientId, massageId)) return null;
  const rows = await getSql().query(`SELECT ${COLUMNS} FROM massages WHERE id = $1 AND patient_id = $2`, [
    massageId,
    patientId,
  ]);
  return z.array(MassageSchema).parse(rows)[0] ?? null;
}

export async function createMassage(patientId: string, input: MassageInput): Promise<string | null> {
  await requireSession();
  if (!areUuids(patientId)) return null;
  const rows = await getSql().query(
    `INSERT INTO massages (patient_id, name, areas, pressure, notes)
     SELECT id, $2, $3::text[], $4, $5 FROM patients WHERE id = $1 RETURNING id`,
    [patientId, input.name, input.areas, input.pressure, input.notes],
  );
  return IdRows.parse(rows)[0]?.id ?? null;
}

export async function updateMassage(patientId: string, massageId: string, input: MassageInput): Promise<boolean> {
  await requireSession();
  if (!areUuids(patientId, massageId)) return false;
  const rows = await getSql().query(
    `UPDATE massages SET name = $3, areas = $4::text[], pressure = $5, notes = $6, updated_at = now()
     WHERE id = $1 AND patient_id = $2 RETURNING id`,
    [massageId, patientId, input.name, input.areas, input.pressure, input.notes],
  );
  return IdRows.parse(rows).length === 1;
}

export async function deleteMassage(patientId: string, massageId: string): Promise<boolean> {
  await requireSession();
  if (!areUuids(patientId, massageId)) return false;
  const rows = await getSql().query("DELETE FROM massages WHERE id = $1 AND patient_id = $2 RETURNING id", [
    massageId,
    patientId,
  ]);
  return IdRows.parse(rows).length === 1;
}
