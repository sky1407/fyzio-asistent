import "server-only";
import { requireSession } from "./auth";
import { getSql } from "./db";

export const EXPORT_VERSION = 1;

export type UserDataExport = {
  format: "fyzio-asistent-export";
  version: typeof EXPORT_VERSION;
  exportedAt: string;
  patients: Record<string, unknown>[];
  plans: Record<string, unknown>[];
  massages: Record<string, unknown>[];
  exercises: Record<string, unknown>[];
  conversations: Record<string, unknown>[];
  messages: Record<string, unknown>[];
};

const OWNED_PATIENTS = "patient_id IN (SELECT id FROM patients WHERE user_id = $1)";

export async function exportUserData(): Promise<UserDataExport> {
  const userId = await requireSession();
  const sql = getSql();
  const [patients, plans, massages, exercises, conversations, messages] = await sql.transaction(
    [
      sql.query(
        `SELECT id, first_name, last_name, birth_year, sex, height_cm::float8 AS height_cm, weight_kg::float8 AS weight_kg,
                occupation, work_type, activity_level, diagnoses, limitations, goals, notes, created_at, updated_at
         FROM patients WHERE user_id = $1 ORDER BY created_at`,
        [userId],
      ),
      sql.query(
        `SELECT id, patient_id, title, content, created_at, updated_at FROM plans WHERE ${OWNED_PATIENTS} ORDER BY created_at`,
        [userId],
      ),
      sql.query(
        `SELECT id, patient_id, name, areas, pressure, notes, created_at, updated_at
         FROM massages WHERE ${OWNED_PATIENTS} ORDER BY created_at`,
        [userId],
      ),
      sql.query(
        `SELECT id, name, description, target, video_url, video_pathname IS NOT NULL AS has_uploaded_video, created_at, updated_at
         FROM exercises WHERE user_id = $1 ORDER BY created_at`,
        [userId],
      ),
      sql.query(
        "SELECT id, patient_id, title, created_at, updated_at FROM conversations WHERE user_id = $1 ORDER BY created_at",
        [userId],
      ),
      sql.query(
        `SELECT m.id, m.conversation_id, m.role, m.content, m.created_at
         FROM messages m JOIN conversations c ON c.id = m.conversation_id
         WHERE c.user_id = $1 ORDER BY m.created_at, m.id`,
        [userId],
      ),
    ],
    { readOnly: true },
  );
  return {
    format: "fyzio-asistent-export",
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    patients,
    plans,
    massages,
    exercises,
    conversations,
    messages,
  };
}
