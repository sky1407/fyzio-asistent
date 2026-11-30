import { beforeEach, describe, expect, it } from "vitest";
import {
  SESSION_TTL_SECONDS,
  createSessionToken,
  hashPassword,
  isValidSessionToken,
  readSessionUserId,
  verifyPassword,
} from "./session-token";

const USER = "3f2b8c1e-4d5a-4b6c-9e7f-0a1b2c3d4e5f";
const OTHER_USER = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";

describe("session token", () => {
  beforeEach(() => {
    process.env.SESSION_SECRET = "a".repeat(48);
  });

  it("accepts a freshly created token and returns its user", () => {
    const token = createSessionToken(USER);
    expect(isValidSessionToken(token)).toBe(true);
    expect(readSessionUserId(token)).toBe(USER);
  });

  it("rejects a token whose user id was swapped", () => {
    const [, expiresAt, signature] = createSessionToken(USER).split(".");
    expect(readSessionUserId(`${OTHER_USER}.${expiresAt}.${signature}`)).toBeNull();
  });

  it("refuses to create a token for an invalid user id", () => {
    expect(() => createSessionToken("not-a-uuid")).toThrow();
  });

  it("rejects an expired token", () => {
    const now = Date.now();
    const token = createSessionToken(USER, now);
    expect(isValidSessionToken(token, now + (SESSION_TTL_SECONDS + 1) * 1000)).toBe(false);
  });

  it("rejects a tampered expiry", () => {
    const [, , signature] = createSessionToken(USER).split(".");
    expect(isValidSessionToken(`${USER}.99999999999.${signature}`)).toBe(false);
  });

  it("rejects a token signed with another secret", () => {
    const token = createSessionToken(USER);
    process.env.SESSION_SECRET = "b".repeat(48);
    expect(isValidSessionToken(token)).toBe(false);
  });

  it("rejects malformed input", () => {
    for (const value of [undefined, "", "abc", "1.2.3", "x.y", ".sig", `${USER}.1.2.3`]) {
      expect(isValidSessionToken(value)).toBe(false);
    }
  });

  it("throws when the secret is too short", () => {
    process.env.SESSION_SECRET = "short";
    expect(() => createSessionToken(USER)).toThrow();
  });
});

describe("verifyPassword", () => {
  const stored = hashPassword("spravne-heslo");

  it("accepts the correct password", () => {
    expect(verifyPassword("spravne-heslo", stored)).toBe(true);
  });

  it("rejects a wrong password", () => {
    expect(verifyPassword("zle-heslo", stored)).toBe(false);
  });

  it("throws on a missing or malformed hash", () => {
    expect(() => verifyPassword("x", "")).toThrow();
    expect(() => verifyPassword("x", "bcrypt:aa:bb")).toThrow();
  });
});
