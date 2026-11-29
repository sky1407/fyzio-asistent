"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { MassageInputSchema, type MassageInput } from "@/lib/massages/model";
import { requireSession } from "@/lib/server/auth";
import { createMassage, deleteMassage, updateMassage } from "@/lib/server/massages";

export type MassageFormValues = { name: string; areas: string[]; pressure: string; notes: string };

export type MassageFormState =
  | {
      message: string;
      errors?: Partial<Record<keyof MassageInput, string>>;
      values: MassageFormValues;
    }
  | undefined;

function readValues(formData: FormData): MassageFormValues {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  return {
    name: text("name"),
    areas: formData.getAll("areas").filter((value): value is string => typeof value === "string"),
    pressure: text("pressure"),
    notes: text("notes"),
  };
}

async function saveMassage(
  patientId: string,
  formData: FormData,
  persist: (input: MassageInput) => Promise<boolean>,
  notFoundMessage: string,
): Promise<MassageFormState> {
  await requireSession();
  const values = readValues(formData);
  const parsed = MassageInputSchema.safeParse(values);
  if (!parsed.success) {
    const errors: Partial<Record<keyof MassageInput, string>> = {};
    for (const issue of parsed.error.issues) errors[issue.path[0] as keyof MassageInput] ??= issue.message;
    return { message: "Skontrolujte zvýraznené polia.", errors, values };
  }

  let saved: boolean;
  try {
    saved = await persist(parsed.data);
  } catch (error) {
    console.error("Saving massage failed:", error);
    return { message: "Masáž sa nepodarilo uložiť. Skúste to znova.", values };
  }
  if (!saved) return { message: notFoundMessage, values };
  revalidatePath("/", "layout");
  redirect(`/pacienti/${patientId}`);
}

export async function createMassageAction(
  patientId: string,
  _previous: MassageFormState,
  formData: FormData,
): Promise<MassageFormState> {
  return saveMassage(
    patientId,
    formData,
    async (input) => (await createMassage(patientId, input)) !== null,
    "Pacient už neexistuje.",
  );
}

export async function updateMassageAction(
  patientId: string,
  massageId: string,
  _previous: MassageFormState,
  formData: FormData,
): Promise<MassageFormState> {
  return saveMassage(
    patientId,
    formData,
    (input) => updateMassage(patientId, massageId, input),
    "Masáž už neexistuje.",
  );
}

export async function deleteMassageAction(patientId: string, massageId: string): Promise<void> {
  await requireSession();
  try {
    await deleteMassage(patientId, massageId);
  } catch (error) {
    console.error("Deleting massage failed:", error);
    throw new Error("Masáž sa nepodarilo vymazať.");
  }
  revalidatePath("/", "layout");
  redirect(`/pacienti/${patientId}`);
}
