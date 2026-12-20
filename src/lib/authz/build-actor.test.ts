import { describe, expect, it } from "vitest";
import { buildActor, type ActorSource } from "./build-actor";
import { can } from "./policy";
import { GUEST } from "./actor";

const USER = "00000000-0000-4000-8000-000000000001";
const SHOP = "00000000-0000-4000-8000-0000000000a1";

function source(overrides: Partial<ActorSource> = {}): ActorSource {
  return { state: "ACTIVE", platformGrants: [], memberships: [], ...overrides };
}

describe("03 A09 actor built from trusted records only", () => {
  it("returns the guest actor without a session or a user record", () => {
    expect(buildActor(null, null, { mfa: false })).toBe(GUEST);
    expect(buildActor(USER, null, { mfa: false })).toBe(GUEST);
  });

  it("drops unknown grants and roles instead of trusting them", () => {
    const actor = buildActor(
      USER,
      source({
        platformGrants: [{ grant: "overview" }, { grant: "superpowers" }],
        memberships: [
          {
            id: "m1",
            shopId: SHOP,
            role: "STAFF",
            shop: { state: "ACTIVE" },
            grants: [{ grant: "catalog" }, { grant: "everything" }],
          },
          { id: "m2", shopId: "other", role: "GOD", shop: { state: "ACTIVE" }, grants: [] },
        ],
      }),
      { mfa: true },
    );
    expect([...actor.platform.grants]).toEqual(["overview"]);
    expect([...actor.shops.keys()]).toEqual([SHOP]);
    expect([...actor.shops.get(SHOP)!.grants]).toEqual(["catalog"]);
  });

  it("treats an unknown account state as suspended (fail closed)", () => {
    const actor = buildActor(USER, source({ state: "WEIRD" }), { mfa: false });
    expect(can(actor, { scope: "self" })).toBe(false);
  });

  it("gives staff of a shop still in SETUP no access; the owner keeps it", () => {
    const setup = (role: string) =>
      buildActor(
        USER,
        source({ memberships: [{ id: "m", shopId: SHOP, role, shop: { state: "SETUP" }, grants: [] }] }),
        {
          mfa: false,
        },
      );
    expect(can(setup("STAFF"), { scope: "member" })).toBe(false);
    expect(can(setup("OWNER"), { scope: "owner", shopId: SHOP })).toBe(true);
  });

  it("recognises root only from the stored root grant, and still requires MFA", () => {
    const root = source({ platformGrants: [{ grant: "root" }] });
    expect(can(buildActor(USER, root, { mfa: false }), { scope: "root" })).toBe(false);
    expect(can(buildActor(USER, root, { mfa: true }), { scope: "root" })).toBe(true);
  });

  it("member scope: workspace entry needs at least one membership", () => {
    expect(can(buildActor(USER, source(), { mfa: false }), { scope: "member" })).toBe(false);
    expect(can(GUEST, { scope: "member" })).toBe(false);
  });
});
