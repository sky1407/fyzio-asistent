"use server";

import { createHash, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { LOGIN_PATH, endSession, startSession } from "@/lib/server/auth";
import { authenticate, createUser } from "@/lib/server/users";
import { LoginSchema, RegisterSchema, firstIssue } from "@/lib/users/model";

export type FormState = { error: string; email?: string; name?: string } | undefined;

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const attempts = new Map<string, { count: number; resetAt: number }>();

function registerFailure(key: string, now: number): void {
  if (attempts.size > 1000) {
    for (const [entryKey, entry] of attempts) if (entry.resetAt <= now) attempts.delete(entryKey);
  }
  const entry = attempts.get(key);
  if (!entry || entry.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

async function attemptKey(scope: "login" | "register"): Promise<string> {
  const requestHeaders = await headers();
  const ip = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  return `${scope}:${ip}`;
}

function isBlocked(key: string, now: number): boolean {
  const entry = attempts.get(key);
  return entry !== undefined && entry.resetAt > now && entry.count >= MAX_ATTEMPTS;
}

function codeMatches(code: string): boolean {
  const expected = process.env.REGISTRATION_CODE;
  if (!expected) throw new Error("REGISTRATION_CODE is not set");
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(code), digest(expected));
}

const TOO_MANY = "Príliš veľa nesprávnych pokusov. Skúste to znova o 15 minút.";

export async function login(_previous: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").slice(0, 254);
  const parsed = LoginSchema.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { error: firstIssue(parsed.error), email };

  const key = await attemptKey("login");
  const now = Date.now();
  if (isBlocked(key, now)) return { error: TOO_MANY, email };

  try {
    const userId = await authenticate(parsed.data.email, parsed.data.password);
    if (!userId) {
      registerFailure(key, now);
      return { error: "Nesprávny e-mail alebo heslo.", email };
    }
    attempts.delete(key);
    await startSession(userId);
  } catch (error) {
    console.error("Login failed:", error);
    return { error: "Prihlásenie sa nepodarilo. Skúste to znova neskôr.", email };
  }
  redirect("/");
}

export async function register(_previous: FormState, formData: FormData): Promise<FormState> {
  const kept = {
    name: String(formData.get("name") ?? "").slice(0, 100),
    email: String(formData.get("email") ?? "").slice(0, 254),
  };
  const parsed = RegisterSchema.safeParse({
    ...kept,
    password: formData.get("password"),
    passwordConfirm: formData.get("passwordConfirm"),
    code: formData.get("code"),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error), ...kept };

  const key = await attemptKey("register");
  const now = Date.now();
  if (isBlocked(key, now)) return { error: TOO_MANY, ...kept };

  try {
    if (!codeMatches(parsed.data.code)) {
      registerFailure(key, now);
      return { error: "Nesprávny registračný kód.", ...kept };
    }
    const result = await createUser(parsed.data);
    if (result.status === "email_taken") return { error: "Účet s týmto e-mailom už existuje.", ...kept };
    attempts.delete(key);
    await startSession(result.id);
  } catch (error) {
    console.error("Registration failed:", error);
    return { error: "Registrácia sa nepodarila. Skúste to znova neskôr.", ...kept };
  }
  redirect("/");
}

export async function logout(): Promise<void> {
  await endSession();
  redirect(LOGIN_PATH);
}
