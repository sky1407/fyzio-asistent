import * as z from "zod";

export const MASSAGE_AREAS = {
  ruky: "Ruky",
  nohy: "Nohy",
  tvar: "Tvár",
  krcna_chrbtica: "Krčná chrbtica",
  chrbat: "Chrbát",
  brucho: "Brucho",
  hrudnik: "Hrudník",
  celotelova: "Celotelová",
} as const;

export type MassageArea = keyof typeof MASSAGE_AREAS;

export const MASSAGE_AREA_KEYS = Object.keys(MASSAGE_AREAS) as [MassageArea, ...MassageArea[]];

export const PRESSURE_MIN = 1;
export const PRESSURE_MAX = 5;
export const PRESSURE_DEFAULT = 3;

export const PRESSURE_LABELS: Record<number, string> = {
  1: "Veľmi jemný",
  2: "Jemný",
  3: "Stredný",
  4: "Silný",
  5: "Veľmi silný",
};

export const MassageInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "Zadajte názov masáže." })
    .max(100, { error: "Maximálne 100 znakov." }),
  areas: z
    .array(z.enum(MASSAGE_AREA_KEYS, { error: "Neplatná oblasť." }))
    .min(1, { error: "Vyberte aspoň jednu oblasť." })
    .transform((areas) => MASSAGE_AREA_KEYS.filter((key) => areas.includes(key))),
  pressure: z.coerce
    .number({ error: "Zvoľte intenzitu tlaku." })
    .int({ error: "Zvoľte intenzitu tlaku." })
    .min(PRESSURE_MIN, { error: `Intenzita je od ${PRESSURE_MIN} do ${PRESSURE_MAX}.` })
    .max(PRESSURE_MAX, { error: `Intenzita je od ${PRESSURE_MIN} do ${PRESSURE_MAX}.` }),
  notes: z.preprocess(
    (value) => value ?? "",
    z.string().trim().max(2000, { error: "Maximálne 2000 znakov." }),
  ),
});

export type MassageInput = z.infer<typeof MassageInputSchema>;

export function pressureLabel(pressure: number): string {
  return PRESSURE_LABELS[pressure] ?? "";
}
