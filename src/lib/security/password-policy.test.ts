import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { commonPasswordCount, isCommonPassword, passwordProblem } from "./password-policy";

describe("D4 / 03 A02 password acceptance", () => {
  it("loads the pinned list, and the file matches the checksum in PROVENANCE.md", () => {
    const provenance = readFileSync("data/passwords/PROVENANCE.md", "utf8");
    const expected = provenance.match(/Derived file SHA-256: `([0-9a-f]{64})`/)?.[1];
    const actual = createHash("sha256").update(readFileSync("data/passwords/common-10plus.txt")).digest("hex");
    expect(actual).toBe(expected);
    expect(commonPasswordCount()).toBe(Number(provenance.match(/Entries: (\d+)/)?.[1]));
  });

  it("refuses breached passwords regardless of case", () => {
    expect(isCommonPassword("1234567890")).toBe(true);
    expect(isCommonPassword("QWERTYUIOP")).toBe(true);
    expect(passwordProblem("Password123")).toBe("passwordCommon");
  });

  it("refuses passwords outside 10–128 characters and non-strings", () => {
    expect(passwordProblem("short")).toBe("passwordLength");
    expect(passwordProblem("x".repeat(129))).toBe("passwordLength");
    expect(passwordProblem(undefined)).toBe("required");
  });

  it("refuses the service name and the account's email name", () => {
    expect(passwordProblem("my-piththala-shop!")).toBe("passwordCommon");
    expect(passwordProblem("amara.perera-2027", { email: "amara.perera@example.invalid" })).toBe("passwordCommon");
    expect(passwordProblem("lamp-x9!stone-river", { email: "ab@example.invalid" })).toBeNull();
  });

  it("accepts a long, uncommon passphrase", () => {
    expect(passwordProblem("brass lamp under monsoon light")).toBeNull();
  });
});
