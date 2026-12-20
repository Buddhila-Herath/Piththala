import { describe, expect, it } from "vitest";
import {
  changePasswordForm,
  profileForm,
  registerForm,
  resetForm,
  signInForm,
  verifyForm,
} from "@/lib/domain/identity-forms";

const issues = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  (r.error?.issues ?? []).map((i) => `${i.path.join(".")}:${i.message}`);

describe("08 FORM01–FORM04: identity form contracts", () => {
  it("register: trims the name, defaults the language and keeps the password exactly", () => {
    const parsed = registerForm.parse({ name: "  Nimal  ", email: "n@example.invalid", password: "  spaced pass  " });
    expect(parsed).toEqual({ name: "Nimal", email: "n@example.invalid", password: "  spaced pass  ", locale: "en" });
  });

  it("register: localized keys for each rule; unknown fields are dropped (B01)", () => {
    const r = registerForm.safeParse({ name: " ", email: "nope", password: "short", locale: "fr" });
    expect(issues(r).sort()).toEqual(
      [
        "email:email",
        'locale:Invalid option: expected one of "en"|"si"|"ta"',
        "name:required",
        "password:passwordLength",
      ].sort(),
    );
    const extra = registerForm.parse({ name: "A", email: "a@example.invalid", password: "x".repeat(10), role: "ROOT" });
    expect(extra).not.toHaveProperty("role");
    expect(
      issues(registerForm.safeParse({ name: "A", email: "a@example.invalid", password: "x".repeat(129) })),
    ).toEqual(["password:passwordLength"]);
  });

  it("FORM03: names in Sinhala and Tamil script are accepted as typed, without ASCII rules", () => {
    for (const name of ["නිමල් පෙරේරා", "கமலா சுப்பிரமணியம்", "O'Neil-Fernando"]) {
      expect(registerForm.parse({ name, email: "n@example.invalid", password: "x".repeat(10) }).name).toBe(name);
    }
  });

  it("sign-in accepts any non-empty password up to the maximum, so old passwords still work", () => {
    expect(signInForm.safeParse({ email: "a@example.invalid", password: "short" }).success).toBe(true);
    expect(issues(signInForm.safeParse({ email: "a@example.invalid", password: "" }))).toEqual(["password:required"]);
  });

  it("reset and change: confirmation must match; tokens have a sane length", () => {
    const token = "t".repeat(32);
    expect(issues(resetForm.safeParse({ token, password: "a".repeat(10), confirm: "b".repeat(10) }))).toEqual([
      "confirm:passwordMismatch",
    ]);
    expect(issues(verifyForm.safeParse({ token: "short" }))).toEqual(["token:invalid"]);
    expect(
      issues(changePasswordForm.safeParse({ currentPassword: "old", newPassword: "n".repeat(10), confirm: "m" })),
    ).toEqual(["confirm:passwordMismatch"]);
  });

  it("profile: version is coerced from form data and must be a positive integer", () => {
    expect(profileForm.parse({ name: "A", locale: "ta", version: "3" })).toEqual({
      name: "A",
      locale: "ta",
      version: 3,
    });
    expect(
      issues(profileForm.safeParse({ name: "A", locale: "xx", version: 0 }))
        .map((i) => i.split(":")[0])
        .sort(),
    ).toEqual(["locale", "version"]);
  });
});
