import "server-only";
import * as z from "zod";
import { getSql } from "./db";
import { hashPassword, verifyPassword } from "./session-token";

export type CreateUserResult = { status: "ok"; id: string } | { status: "email_taken" };

const DUMMY_HASH = hashPassword("dummy-password-for-timing");

const CredentialRows = z.array(z.object({ id: z.uuid(), password_hash: z.string() }));
const IdRows = z.array(z.object({ id: z.uuid() }));

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}

export async function createUser(input: { email: string; name: string; password: string }): Promise<CreateUserResult> {
  try {
    const rows = IdRows.parse(
      await getSql().query("INSERT INTO users (email, name, password_hash) VALUES ($1, $2, $3) RETURNING id", [
        input.email,
        input.name,
        hashPassword(input.password),
      ]),
    );
    return { status: "ok", id: rows[0].id };
  } catch (error) {
    if (isUniqueViolation(error)) return { status: "email_taken" };
    throw error;
  }
}

export async function authenticate(email: string, password: string): Promise<string | null> {
  const rows = CredentialRows.parse(
    await getSql().query("SELECT id, password_hash FROM users WHERE lower(email) = lower($1)", [email]),
  );
  const user = rows[0];
  const matches = verifyPassword(password, user?.password_hash ?? DUMMY_HASH);
  return user && matches ? user.id : null;
}
