/**
 * Permission matrix register (03 D03; spec "Permission matrix" A001–A116, p.17 "permissions.csv").
 *
 * `docs/contracts/permissions.csv` is transcribed mechanically from the specification. This test
 * keeps it complete and internally consistent: every operation's seven role values must agree with
 * its scope code (spec p.19). The policy layer implements exactly these scope rules, and
 * `matrix.test.ts` (from M2 Phase 3) evaluates each implemented operation against the same rows.
 */
import { describe, expect, it } from "vitest";
import { PLATFORM_GRANTS, SHOP_GRANTS } from "@/lib/domain/values";
import { loadMatrix, ROLES, type MatrixRow, type Role } from "../support/permission-matrix";

const rows = loadMatrix();
const all = (row: MatrixRow, value: string, roles: readonly Role[]) => roles.every((r) => row.values[r] === value);

describe("permission matrix register (03 D03)", () => {
  it("lists A001–A116 exactly once, in order", () => {
    expect(rows.map((r) => r.action)).toEqual(
      Array.from({ length: 116 }, (_, i) => `A${String(i + 1).padStart(3, "0")}`),
    );
  });

  it.each(rows.map((r) => [r.action, r] as const))("%s values agree with its scope code", (_id, row) => {
    const [kind, grant] = row.scope.split(".");
    const signedIn = ROLES.filter((r) => r !== "guest");
    switch (kind) {
      case "public":
        expect(all(row, "Public", ROLES)).toBe(true);
        break;
      case "cart":
        expect(all(row, "Bag", ROLES)).toBe(true);
        break;
      case "self":
        expect(row.values.guest).toBe("Deny");
        expect(all(row, "Own", signedIn)).toBe(true);
        break;
      case "demo":
        expect(row.values.guest).toBe("Deny");
        expect(all(row, "Own test", signedIn)).toBe(true);
        break;
      case "applicant":
        expect(row.values.applicant).toBe("Own");
        expect(
          all(
            row,
            "Deny",
            ROLES.filter((r) => r !== "applicant"),
          ),
        ).toBe(true);
        break;
      case "file":
        expect(row.values.guest).toBe("Deny");
        expect(all(row, "Own", ["buyer", "applicant", "shop_admin", "shop_staff"])).toBe(true);
        expect(row.values.super_admin).toBe("Review scope");
        expect(row.values.platform_staff).toBe("Review grant");
        break;
      case "shop":
        expect(row.values.shop_admin).toBe("Shop");
        if (grant === "member") expect(row.values.shop_staff).toBe("Member");
        else {
          expect(SHOP_GRANTS as readonly string[]).toContain(grant);
          expect(row.values.shop_staff).toBe(grant);
        }
        expect(all(row, "Deny", ["guest", "buyer", "applicant", "super_admin", "platform_staff"])).toBe(true);
        break;
      case "owner":
        expect(row.values.shop_admin).toBe("Shop");
        expect(
          all(
            row,
            "Deny",
            ROLES.filter((r) => r !== "shop_admin"),
          ),
        ).toBe(true);
        break;
      case "platform":
        expect(PLATFORM_GRANTS as readonly string[]).toContain(grant);
        expect(row.values.super_admin).toBe("Platform");
        expect(row.values.platform_staff).toBe(grant);
        expect(all(row, "Deny", ["guest", "buyer", "applicant", "shop_admin", "shop_staff"])).toBe(true);
        break;
      case "root":
        expect(row.values.super_admin).toBe("Platform");
        expect(
          all(
            row,
            "Deny",
            ROLES.filter((r) => r !== "super_admin"),
          ),
        ).toBe(true);
        break;
      default:
        throw new Error(`unknown scope ${row.scope}`);
    }
  });

  it("platform membership never confers shop or buyer-cart privileges beyond the signed-in default (spec p.19)", () => {
    for (const row of rows.filter((r) => r.scope.startsWith("shop.") || r.scope === "owner")) {
      expect(row.values.super_admin).toBe("Deny");
      expect(row.values.platform_staff).toBe("Deny");
    }
  });
});
