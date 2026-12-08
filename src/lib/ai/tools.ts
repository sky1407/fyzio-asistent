import * as z from "zod";

export const MAX_TOOL_ROUNDS = 3;
export const TOOL_RESULT_LIMIT = 6000;

export type ToolName = "search_exercises" | "list_exercise_library" | "get_patient_plans";

export type ToolCall = { id: string; name: string; args: unknown };

export type ToolDefinition = {
  name: ToolName;
  description: string;
  parameters: { type: "object"; properties: Record<string, object>; required: string[] };
};

export const AGENT_TOOLS: ToolDefinition[] = [
  {
    name: "search_exercises",
    description:
      "Vyhľadá cviky v knižnici terapeutky podľa názvu, cieľovej oblasti alebo popisu (napr. 'driek', 'rameno', 'mobilita bedra'). Vráti najviac 15 cvikov s popisom.",
    parameters: {
      type: "object",
      properties: { query: { type: "string", description: "Hľadaný výraz, jedno až tri slová." } },
      required: ["query"],
    },
  },
  {
    name: "list_exercise_library",
    description:
      "Vráti zoznam názvov všetkých cvikov v knižnici terapeutky s cieľovou oblasťou. Použi, ak vyhľadávanie nič nenašlo alebo potrebuješ prehľad.",
    parameters: { type: "object", properties: {}, required: [] },
  },
  {
    name: "get_patient_plans",
    description:
      "Vráti posledné uložené rehabilitačné plány aktuálneho pacienta (názov, dátum, obsah). Použi, ak treba nadviazať na predchádzajúcu liečbu.",
    parameters: { type: "object", properties: {}, required: [] },
  },
];

const ArgsSchemas = {
  search_exercises: z.object({ query: z.string().trim().min(1).max(100) }),
  list_exercise_library: z.object({}).loose(),
  get_patient_plans: z.object({}).loose(),
} satisfies Record<ToolName, z.ZodType>;

export type ToolArgs = { [K in ToolName]: z.infer<(typeof ArgsSchemas)[K]> };

export type ParsedToolCall = { [K in ToolName]: { name: K; args: ToolArgs[K] } }[ToolName];

export function toolsFor(hasPatient: boolean): ToolDefinition[] {
  return hasPatient ? AGENT_TOOLS : AGENT_TOOLS.filter((tool) => tool.name !== "get_patient_plans");
}

function isToolName(name: string): name is ToolName {
  return name in ArgsSchemas;
}

export function parseToolCall(call: ToolCall): ParsedToolCall | { error: string } {
  if (!isToolName(call.name)) return { error: `Neznámy nástroj ${call.name}.` };
  const parsed = ArgsSchemas[call.name].safeParse(call.args ?? {});
  if (!parsed.success) return { error: `Neplatné parametre pre ${call.name}.` };
  return { name: call.name, args: parsed.data } as ParsedToolCall;
}

export function parseArguments(raw: string): unknown {
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function formatToolResult(value: unknown): string {
  const json = JSON.stringify(value);
  return json.length > TOOL_RESULT_LIMIT ? `${json.slice(0, TOOL_RESULT_LIMIT)}…(skrátené)` : json;
}

export const TOOLS_PROMPT = `## Nástroje
Máš k dispozícii nástroje na čítanie údajov terapeutky. Knižnicu cvikov ani predchádzajúce plány v kontexte nemáš – ak ich potrebuješ, zavolaj nástroj.
- Pred návrhom cvikov vyhľadaj vhodné cviky v knižnici (search_exercises). Ak sa cvik z knižnice hodí, uprednostni ho a použi presne jeho názov. Ďalšie cviky navrhni, iba ak v knižnici chýba vhodný.
- Ak nadväzuješ na predchádzajúcu liečbu pacienta, prečítaj si jeho plány (get_patient_plans).
- Na všeobecné otázky nástroje nevolaj. Nástroje nikdy nespomínaj v odpovedi.`;
