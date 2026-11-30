import { createHash, timingSafeEqual } from "node:crypto";

export function registrationCodeMatches(input: string, expected: string | undefined): boolean {
  const normalizedExpected = expected?.trim();
  if (!normalizedExpected) throw new Error("REGISTRATION_CODE is not set");
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(input.trim()), digest(normalizedExpected));
}
