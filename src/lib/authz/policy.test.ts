import { describe, expect, it } from "vitest";
import type { PlatformGrant, ShopGrant } from "@/lib/domain/values";
import { GUEST, type Actor } from "./actor";
import { authorize, can } from "./policy";

const SHOP_A = "00000000-0000-4000-8000-0000000000a1";
const SHOP_B = "00000000-0000-4000-8000-0000000000b1";

function user(overrides: Partial<Actor> = {}): Actor {
  return {
    kind: "user",
    userId: "00000000-0000-4000-8000-000000000001",
    state: "ACTIVE",
    mfa: false,
    platform: { root: false, grants: new Set<PlatformGrant>() },
    shops: new Map(),
    ...overrides,
  };
}

function staff(shopId: string, grants: ShopGrant[]): Actor {
  return user({
    shops: new Map([[shopId, { shopId, membershipId: "m", role: "STAFF", grants: new Set(grants) }]]),
  });
}

describe("A09/P13 RBAC with tenant scope (deny by default)", () => {
  it("T01: guests get 401 and members without permission get 403", () => {
    expect(() => authorize(GUEST, { scope: "self" })).toThrow(expect.objectContaining({ code: "UNAUTHENTICATED" }));
    expect(() => authorize(user(), { scope: "shop", shopId: SHOP_A, grant: "catalog" })).toThrow(
      expect.objectContaining({ code: "FORBIDDEN" }),
    );
  });

  it("public operations are open to everyone", () => {
    expect(can(GUEST, { scope: "public" })).toBe(true);
  });

  it("T02: Shop A staff cannot act on Shop B", () => {
    const a = staff(SHOP_A, ["catalog", "fulfillment"]);
    expect(can(a, { scope: "shop", shopId: SHOP_A, grant: "catalog" })).toBe(true);
    expect(can(a, { scope: "shop", shopId: SHOP_B, grant: "catalog" })).toBe(false);
  });

  it("spec p.2: an inventory grant alone confers no finance access", () => {
    const s = staff(SHOP_A, ["inventory"]);
    expect(can(s, { scope: "shop", shopId: SHOP_A, grant: "inventory" })).toBe(true);
    expect(can(s, { scope: "shop", shopId: SHOP_A, grant: "finance" })).toBe(false);
    expect(can(s, { scope: "owner", shopId: SHOP_A })).toBe(false);
  });

  it("owners hold every grant in their own shop only", () => {
    const owner = user({
      shops: new Map([[SHOP_A, { shopId: SHOP_A, membershipId: "m", role: "OWNER", grants: new Set<ShopGrant>() }]]),
    });
    expect(can(owner, { scope: "shop", shopId: SHOP_A, grant: "finance" })).toBe(true);
    expect(can(owner, { scope: "owner", shopId: SHOP_B })).toBe(false);
  });

  it("A01/A10: platform grants require MFA; root is Super-admin only", () => {
    const noMfa = user({ platform: { root: false, grants: new Set<PlatformGrant>(["catalog"]) } });
    const withMfa = user({ mfa: true, platform: { root: false, grants: new Set<PlatformGrant>(["catalog"]) } });
    expect(can(noMfa, { scope: "platform", grant: "catalog" })).toBe(false);
    expect(can(withMfa, { scope: "platform", grant: "catalog" })).toBe(true);
    expect(can(withMfa, { scope: "platform", grant: "finance" })).toBe(false);
    expect(can(withMfa, { scope: "root" })).toBe(false);
    const root = user({ mfa: true, platform: { root: true, grants: new Set<PlatformGrant>() } });
    expect(can(root, { scope: "root" })).toBe(true);
  });

  it("platform membership confers no shop access (no impersonation)", () => {
    const root = user({ mfa: true, platform: { root: true, grants: new Set<PlatformGrant>() } });
    expect(can(root, { scope: "shop", shopId: SHOP_A, grant: "catalog" })).toBe(false);
  });

  it("suspended accounts are denied even for self operations", () => {
    expect(can(user({ state: "SUSPENDED" }), { scope: "self" })).toBe(false);
  });
});
