import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, createSessionToken, readSessionUserId } from "./session-token";

export const LOGIN_PATH = "/prihlasenie";

export async function startSession(userId: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, createSessionToken(userId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function endSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export const getSessionUserId = cache(async (): Promise<string | null> => {
  await connection();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  try {
    return readSessionUserId(token);
  } catch (error) {
    console.error("Session verification failed:", error);
    return null;
  }
});

export async function hasSession(): Promise<boolean> {
  return (await getSessionUserId()) !== null;
}

export async function requireSession(): Promise<string> {
  const userId = await getSessionUserId();
  if (!userId) redirect(LOGIN_PATH);
  return userId;
}
