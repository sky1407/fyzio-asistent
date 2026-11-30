import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "fa_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET is missing or shorter than 32 characters");
  }
  return secret;
}

function sign(value: string): string {
  return createHmac("sha256", getSecret()).update(value).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function createSessionToken(userId: string, now: number = Date.now()): string {
  if (!UUID_PATTERN.test(userId)) throw new Error("Invalid user id");
  const expiresAt = String(Math.floor(now / 1000) + SESSION_TTL_SECONDS);
  return `${userId}.${expiresAt}.${sign(`${userId}.${expiresAt}`)}`;
}

export function readSessionUserId(token: string | undefined, now?: number): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [userId, expiresAt, signature] = parts;
  if (!UUID_PATTERN.test(userId) || !/^\d{1,12}$/.test(expiresAt)) return null;
  if (!safeEqual(signature, sign(`${userId}.${expiresAt}`))) return null;
  return Number(expiresAt) > Math.floor((now ?? Date.now()) / 1000) ? userId : null;
}

export function isValidSessionToken(token: string | undefined, now?: number): boolean {
  return readSessionUserId(token, now) !== null;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  return `scrypt:${salt.toString("hex")}:${scryptSync(password, salt, 64).toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  if (!stored) throw new Error("Password hash is missing");
  const [algorithm, saltHex, hashHex] = stored.split(":");
  if (algorithm !== "scrypt" || !saltHex || !hashHex) {
    throw new Error("Password hash has an invalid format");
  }
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(password, Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(actual, expected);
}
