import { describe, expect, it } from "vitest";
import { LoginSchema, RegisterSchema, firstIssue } from "./model";

const valid = {
  name: "  Jana Nováková ",
  email: " Jana@Example.SK ",
  password: "dlhe-heslo-123",
  passwordConfirm: "dlhe-heslo-123",
  code: " kod ",
};

describe("RegisterSchema", () => {
  it("normalizes email, name and code", () => {
    const result = RegisterSchema.parse(valid);
    expect(result.email).toBe("jana@example.sk");
    expect(result.name).toBe("Jana Nováková");
    expect(result.code).toBe("kod");
  });

  it("rejects a short password", () => {
    const result = RegisterSchema.safeParse({ ...valid, password: "kratke", passwordConfirm: "kratke" });
    expect(result.success).toBe(false);
    if (!result.success) expect(firstIssue(result.error)).toContain("aspoň 10");
  });

  it("rejects mismatched passwords", () => {
    const result = RegisterSchema.safeParse({ ...valid, passwordConfirm: "ine-heslo-123" });
    expect(result.success).toBe(false);
    if (!result.success) expect(firstIssue(result.error)).toBe("Heslá sa nezhodujú.");
  });

  it("rejects an invalid email and a missing code", () => {
    expect(RegisterSchema.safeParse({ ...valid, email: "nie-je-email" }).success).toBe(false);
    expect(RegisterSchema.safeParse({ ...valid, code: "  " }).success).toBe(false);
  });
});

describe("LoginSchema", () => {
  it("normalizes the email and requires a password", () => {
    expect(LoginSchema.parse({ email: "A@B.SK", password: "x" }).email).toBe("a@b.sk");
    expect(LoginSchema.safeParse({ email: "a@b.sk", password: "" }).success).toBe(false);
  });
});
