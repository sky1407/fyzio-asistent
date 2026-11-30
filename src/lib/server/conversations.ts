import "server-only";
import * as z from "zod";
import { requireSession } from "./auth";
import { getSql } from "./db";
import type { ChatTurn } from "./ai-common";

export const HISTORY_LIMIT = 30;

const ConversationSummarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  updated_label: z.string(),
});

const ConversationSchema = z.object({ id: z.uuid(), patient_id: z.uuid().nullable() });

const MessageSchema = z.object({
  id: z.uuid(),
  role: z.enum(["user", "model"]),
  content: z.string(),
});

const IdRows = z.array(z.object({ id: z.uuid() }));

export type ConversationSummary = z.infer<typeof ConversationSummarySchema>;
export type ChatMessage = z.infer<typeof MessageSchema>;

function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}

export function conversationTitle(message: string): string {
  const singleLine = message.replace(/\s+/g, " ").trim();
  return singleLine.length > 80 ? `${singleLine.slice(0, 77)}…` : singleLine;
}

export async function listConversations(patientId: string | null): Promise<ConversationSummary[]> {
  const userId = await requireSession();
  if (patientId !== null && !isUuid(patientId)) return [];
  const rows = await getSql().query(
    `SELECT id, title, to_char(updated_at AT TIME ZONE 'Europe/Bratislava', 'FMDD. FMMM. YYYY HH24:MI') AS updated_label
     FROM conversations WHERE user_id = $2 AND patient_id IS NOT DISTINCT FROM $1 ORDER BY updated_at DESC LIMIT 100`,
    [patientId, userId],
  );
  return z.array(ConversationSummarySchema).parse(rows);
}

export async function getConversation(id: string): Promise<z.infer<typeof ConversationSchema> | null> {
  const userId = await requireSession();
  if (!isUuid(id)) return null;
  const rows = await getSql().query("SELECT id, patient_id FROM conversations WHERE id = $1 AND user_id = $2", [
    id,
    userId,
  ]);
  return z.array(ConversationSchema).parse(rows)[0] ?? null;
}

export async function listMessages(conversationId: string): Promise<ChatMessage[]> {
  const userId = await requireSession();
  if (!isUuid(conversationId)) return [];
  const rows = await getSql().query(
    `SELECT m.id, m.role, m.content FROM messages m
     JOIN conversations c ON c.id = m.conversation_id
     WHERE m.conversation_id = $1 AND c.user_id = $2
     ORDER BY m.created_at, m.id`,
    [conversationId, userId],
  );
  return z.array(MessageSchema).parse(rows);
}

export async function recentTurns(conversationId: string, excludeMessageId?: string): Promise<ChatTurn[]> {
  const messages = await listMessages(conversationId);
  return messages
    .filter((message) => message.id !== excludeMessageId)
    .slice(-HISTORY_LIMIT)
    .map(({ role, content }) => ({ role, content }));
}

export async function createConversation(patientId: string | null, title: string): Promise<string> {
  const userId = await requireSession();
  if (patientId !== null && !isUuid(patientId)) throw new Error("Patient not found");
  const rows = await getSql().query(
    `INSERT INTO conversations (user_id, patient_id, title)
     SELECT $3::uuid, $1::uuid, $2::text
     WHERE $1::uuid IS NULL OR EXISTS (SELECT 1 FROM patients WHERE id = $1::uuid AND user_id = $3)
     RETURNING id`,
    [patientId, title, userId],
  );
  const created = IdRows.parse(rows)[0];
  if (!created) throw new Error("Patient not found");
  return created.id;
}

export async function addUserMessage(conversationId: string, content: string): Promise<void> {
  const userId = await requireSession();
  const sql = getSql();
  await sql.transaction([
    sql.query(
      `INSERT INTO messages (conversation_id, role, content)
       SELECT id, 'user', $2::text FROM conversations WHERE id = $1 AND user_id = $3`,
      [conversationId, content, userId],
    ),
    sql.query("UPDATE conversations SET updated_at = now() WHERE id = $1 AND user_id = $2", [conversationId, userId]),
  ]);
}

export type AnswerWriter = (content: string) => Promise<void>;

export async function answerWriter(conversationId: string, answerId: string, revision: number): Promise<AnswerWriter> {
  const userId = await requireSession();
  const sql = getSql();
  return async (content) => {
    await sql.transaction([
      sql.query(
        `INSERT INTO messages (id, conversation_id, role, content, revision)
         SELECT $1::uuid, id, 'model', $3::text, $4::int FROM conversations WHERE id = $2 AND user_id = $5
         ON CONFLICT (id) DO UPDATE SET content = EXCLUDED.content, revision = EXCLUDED.revision
         WHERE messages.conversation_id = EXCLUDED.conversation_id
           AND messages.role = 'model'
           AND messages.revision <= EXCLUDED.revision`,
        [answerId, conversationId, content, revision, userId],
      ),
      sql.query("UPDATE conversations SET updated_at = now() WHERE id = $1 AND user_id = $2", [conversationId, userId]),
    ]);
  };
}

export async function deleteConversation(id: string): Promise<boolean> {
  const userId = await requireSession();
  if (!isUuid(id)) return false;
  const rows = await getSql().query("DELETE FROM conversations WHERE id = $1 AND user_id = $2 RETURNING id", [
    id,
    userId,
  ]);
  return IdRows.parse(rows).length === 1;
}
