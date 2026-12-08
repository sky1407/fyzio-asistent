import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import type { Redactor } from "@/lib/ai/redact";
import { formatToolResult, parseToolCall, type ParsedToolCall, type ToolCall } from "@/lib/ai/tools";
import type { Patient } from "@/lib/patients/model";
import { listExercises, listLibraryForAi } from "./exercises";
import { getPlan, listPlans } from "./plans";

const SEARCH_LIMIT = 15;
const PLAN_LIMIT = 3;
const PLAN_CONTENT_LIMIT = 1500;

type ToolExecutor = (call: ToolCall) => Promise<string>;

async function run(call: ParsedToolCall, patient: Patient | null): Promise<unknown> {
  switch (call.name) {
    case "search_exercises": {
      const found = await listExercises(call.args.query);
      return {
        count: found.length,
        exercises: found.slice(0, SEARCH_LIMIT).map((exercise) => ({
          name: exercise.name,
          target: exercise.target,
          description: exercise.description.slice(0, 400),
        })),
      };
    }
    case "list_exercise_library":
      return { exercises: await listLibraryForAi() };
    case "get_patient_plans": {
      if (!patient) return { error: "Rozhovor nie je viazaný na pacienta." };
      const summaries = (await listPlans(patient.id)).slice(0, PLAN_LIMIT);
      const plans = await Promise.all(summaries.map((summary) => getPlan(patient.id, summary.id)));
      return {
        plans: plans
          .filter((plan) => plan !== null)
          .map((plan) => ({
            title: plan.title,
            updated: plan.updated_label,
            content: plan.content.slice(0, PLAN_CONTENT_LIMIT),
          })),
      };
    }
  }
}

export function createToolExecutor(patient: Patient | null, redact: Redactor): ToolExecutor {
  const inRequestContext = AsyncLocalStorage.snapshot();
  return async (call) => {
    const parsed = parseToolCall(call);
    if ("error" in parsed) return formatToolResult(parsed);
    try {
      return redact(formatToolResult(await inRequestContext(() => run(parsed, patient))));
    } catch (error) {
      console.error(`Tool ${call.name} failed:`, error);
      return formatToolResult({ error: "Nástroj zlyhal." });
    }
  };
}
