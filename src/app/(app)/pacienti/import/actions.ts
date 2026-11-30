"use server";

import { revalidatePath } from "next/cache";
import { CSV_MAX_BYTES, parsePatientsCsv } from "@/lib/patients/csv";
import { requireSession } from "@/lib/server/auth";
import { importPatients } from "@/lib/server/patients";

export type ImportActionResult =
  | { ok: true; imported: number; skippedDuplicates: number; invalid: number }
  | { ok: false; error: string };

export async function importPatientsAction(csvText: string): Promise<ImportActionResult> {
  await requireSession();
  if (typeof csvText !== "string" || csvText.length > CSV_MAX_BYTES) {
    return { ok: false, error: "Súbor je príliš veľký (maximum 900 kB)." };
  }
  const parsed = parsePatientsCsv(csvText);
  if (parsed.rows.length === 0) {
    return { ok: false, error: parsed.errors[0]?.message ?? "V súbore nie sú žiadni pacienti na import." };
  }
  try {
    const result = await importPatients(parsed.rows.map((row) => row.input));
    revalidatePath("/", "layout");
    return { ok: true, ...result, invalid: parsed.errors.length };
  } catch (error) {
    console.error("Patient import failed:", error);
    return { ok: false, error: "Import sa nepodaril. Časť pacientov sa mohla uložiť, skontrolujte zoznam." };
  }
}
