import "server-only";
import * as z from "zod";
import { LIBRARY_LIMIT, type LibraryExercise } from "@/lib/ai/context";
import { EXERCISE_FIELDS, ExerciseSchema, exerciseKey, type Exercise, type ExerciseInput } from "@/lib/exercises/model";
import { requireSession } from "./auth";
import { getSql } from "./db";

export type SaveExerciseResult = { status: "ok"; id: string } | { status: "duplicate" } | { status: "not_found" };

const COLUMNS = `id, ${EXERCISE_FIELDS.join(", ")}, video_pathname IS NOT NULL AS has_video`;
const ExerciseRows = z.array(ExerciseSchema);
const IdRows = z.array(z.object({ id: z.uuid() }));
const VideoRows = z.array(z.object({ video_pathname: z.string().nullable() }));

function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export async function listExercises(search: string): Promise<Exercise[]> {
  const userId = await requireSession();
  const term = search.trim().slice(0, 100);
  const sql = getSql();
  const rows = term
    ? await sql.query(
        `SELECT ${COLUMNS} FROM exercises
         WHERE user_id = $2 AND unaccent(name || ' ' || target || ' ' || description) ILIKE unaccent($1)
         ORDER BY lower(name) LIMIT 1000`,
        [`%${escapeLike(term)}%`, userId],
      )
    : await sql.query(`SELECT ${COLUMNS} FROM exercises WHERE user_id = $1 ORDER BY lower(name) LIMIT 1000`, [userId]);
  return ExerciseRows.parse(rows);
}

export async function getExercise(id: string): Promise<Exercise | null> {
  const userId = await requireSession();
  if (!isUuid(id)) return null;
  return (
    ExerciseRows.parse(
      await getSql().query(`SELECT ${COLUMNS} FROM exercises WHERE id = $1 AND user_id = $2`, [id, userId]),
    )[0] ?? null
  );
}

export async function createExercise(input: ExerciseInput): Promise<SaveExerciseResult> {
  const userId = await requireSession();
  if ((await takenKeys(userId)).has(exerciseKey(input.name))) return { status: "duplicate" };
  const placeholders = EXERCISE_FIELDS.map((_, index) => `$${index + 2}`).join(", ");
  const rows = IdRows.parse(
    await getSql().query(
      `INSERT INTO exercises (user_id, ${EXERCISE_FIELDS.join(", ")}) VALUES ($1, ${placeholders})
       ON CONFLICT (user_id, (lower(name))) DO NOTHING RETURNING id`,
      [userId, ...EXERCISE_FIELDS.map((field) => input[field])],
    ),
  );
  return rows[0] ? { status: "ok", id: rows[0].id } : { status: "duplicate" };
}

export async function updateExercise(id: string, input: ExerciseInput): Promise<SaveExerciseResult> {
  const userId = await requireSession();
  if (!isUuid(id)) return { status: "not_found" };
  if ((await takenKeys(userId, id)).has(exerciseKey(input.name))) return { status: "duplicate" };
  const assignments = EXERCISE_FIELDS.map((field, index) => `${field} = $${index + 3}`).join(", ");
  try {
    const rows = IdRows.parse(
      await getSql().query(
        `UPDATE exercises SET ${assignments}, updated_at = now() WHERE id = $1 AND user_id = $2 RETURNING id`,
        [id, userId, ...EXERCISE_FIELDS.map((field) => input[field])],
      ),
    );
    return rows[0] ? { status: "ok", id } : { status: "not_found" };
  } catch (error) {
    if (isUniqueViolation(error)) return { status: "duplicate" };
    throw error;
  }
}

async function takenKeys(userId: string, excludeId?: string): Promise<Set<string>> {
  const rows = z
    .array(z.object({ id: z.uuid(), name: z.string() }))
    .parse(await getSql().query("SELECT id, name FROM exercises WHERE user_id = $1", [userId]));
  return new Set(rows.filter((row) => row.id !== excludeId).map((row) => exerciseKey(row.name)));
}

export async function listLibraryForAi(): Promise<LibraryExercise[]> {
  const userId = await requireSession();
  const rows = await getSql().query(
    "SELECT name, target FROM exercises WHERE user_id = $2 ORDER BY updated_at DESC LIMIT $1",
    [LIBRARY_LIMIT, userId],
  );
  return z.array(z.object({ name: z.string(), target: z.string() })).parse(rows);
}

export async function listExerciseKeys(): Promise<Set<string>> {
  const userId = await requireSession();
  return takenKeys(userId);
}

export async function addExercises(candidates: ExerciseInput[]): Promise<number> {
  const userId = await requireSession();
  const taken = await takenKeys(userId);
  const inputs = candidates.filter((input) => {
    const key = exerciseKey(input.name);
    if (taken.has(key)) return false;
    taken.add(key);
    return true;
  });
  if (inputs.length === 0) return 0;
  const column = (field: keyof ExerciseInput) => inputs.map((input) => input[field]);
  const rows = await getSql().query(
    `INSERT INTO exercises (user_id, name, target, description, video_url)
     SELECT $5::uuid, * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[])
     ON CONFLICT (user_id, (lower(name))) DO NOTHING RETURNING id`,
    [column("name"), column("target"), column("description"), column("video_url"), userId],
  );
  return IdRows.parse(rows).length;
}

export async function deleteExercise(id: string): Promise<{ deleted: boolean; videoPathname: string | null }> {
  const userId = await requireSession();
  if (!isUuid(id)) return { deleted: false, videoPathname: null };
  const rows = VideoRows.parse(
    await getSql().query("DELETE FROM exercises WHERE id = $1 AND user_id = $2 RETURNING video_pathname", [id, userId]),
  );
  return { deleted: rows.length === 1, videoPathname: rows[0]?.video_pathname ?? null };
}

export async function getExerciseVideoPath(id: string): Promise<string | null> {
  const userId = await requireSession();
  if (!isUuid(id)) return null;
  const rows = VideoRows.parse(
    await getSql().query("SELECT video_pathname FROM exercises WHERE id = $1 AND user_id = $2", [id, userId]),
  );
  return rows[0]?.video_pathname ?? null;
}

export type SetVideoResult = { status: "ok"; previous: string | null } | { status: "not_found" };

export async function setExerciseVideo(id: string, pathname: string | null): Promise<SetVideoResult> {
  const userId = await requireSession();
  if (!isUuid(id)) return { status: "not_found" };
  const rows = VideoRows.parse(
    await getSql().query(
      `UPDATE exercises e SET video_pathname = $3, updated_at = now()
       FROM (SELECT id, video_pathname FROM exercises WHERE id = $1 AND user_id = $2 FOR UPDATE) old
       WHERE e.id = old.id
       RETURNING old.video_pathname`,
      [id, userId, pathname],
    ),
  );
  return rows.length === 1 ? { status: "ok", previous: rows[0].video_pathname } : { status: "not_found" };
}
