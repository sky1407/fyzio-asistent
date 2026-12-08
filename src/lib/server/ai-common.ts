import "server-only";
import type { ToolCall, ToolDefinition } from "@/lib/ai/tools";

export type ChatTurn = { role: "user" | "model"; content: string };

export type AgentTools = { tools: ToolDefinition[]; execute: (call: ToolCall) => Promise<string> };

export type AiErrorKind = "config" | "overloaded" | "rate_limited" | "failed";

export class AiError extends Error {
  constructor(
    readonly kind: AiErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "AiError";
  }
}

export const AI_ERROR_RESPONSES: Record<AiErrorKind, { status: number; message: string }> = {
  config: { status: 500, message: "AI asistent nie je nastavený (chýba API kľúč)." },
  overloaded: { status: 503, message: "AI je momentálne preťažená. Skúste to o chvíľu znova." },
  rate_limited: { status: 429, message: "Denné limity všetkých AI modelov sú vyčerpané. Skúste to neskôr." },
  failed: { status: 502, message: "AI neodpovedala. Skúste to znova." },
};

export const REQUEST_TIMEOUT_MS = 120_000;

export async function* readTextChunks(body: ReadableStream<BufferSource>): AsyncGenerator<string> {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      yield value;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

export function streamFromGenerator(generator: AsyncGenerator<string>): ReadableStream<string> {
  return new ReadableStream<string>({
    async pull(controller) {
      try {
        const { done, value } = await generator.next();
        if (done) controller.close();
        else controller.enqueue(value);
      } catch (error) {
        controller.error(error);
      }
    },
    async cancel() {
      await generator.return(undefined);
    },
  });
}

export function errorKindFromStatus(status: number): AiErrorKind {
  if (status === 429) return "rate_limited";
  if (status === 503 || status === 500) return "overloaded";
  if (status === 401 || status === 403) return "config";
  return "failed";
}
