/**
 * Database integrity tests (05 DD04, DD08, DBM01; 03 DB03, DB04). They run against a real, disposable
 * PostgreSQL database that has had `prisma migrate deploy` applied. Set TEST_DATABASE_URL; the suite
 * refuses any URL that does not point at localhost, so it can never touch Neon or production.
 * Every test runs inside a transaction that is rolled back.
 */
import { readFileSync } from "node:fs";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL ?? "";
if (!/^postgres(ql)?:\/\/[^@]*@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) {
  throw new Error("TEST_DATABASE_URL must point at a local disposable database (see npm run test:db).");
}

const db = new Client({ connectionString: url });
beforeAll(() => db.connect());
afterAll(() => db.end());

/** Runs `fn` in a transaction that is always rolled back; returns the Postgres error code, if any. */
async function inRollback(fn: () => Promise<unknown>): Promise<string | null> {
  await db.query("BEGIN");
  try {
    await fn();
    return null;
  } catch (err) {
    return (err as { code?: string }).code ?? "unknown";
  } finally {
    await db.query("ROLLBACK");
  }
}

const id = async () => (await db.query<{ id: string }>("SELECT gen_random_uuid() AS id")).rows[0].id;

async function insertUser(overrides: Record<string, unknown> = {}) {
  const row = { id: await id(), email: `${await id()}@example.test`, name: "Test", ...overrides };
  const cols = Object.keys(row);
  await db.query(
    `INSERT INTO "User" (${cols.map((c) => `"${c}"`).join(", ")}, "updatedAt") VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")}, now())`,
    Object.values(row),
  );
  return row.id as string;
}

async function insertShop(ownerId: string) {
  const applicationId = await id();
  await db.query(
    `INSERT INTO "Application" (id, "userId", business, district, contact, story, "updatedAt")
     VALUES ($1, $2, 'Brass Co', 'Kandy', 'contact', 'story', now())`,
    [applicationId, ownerId],
  );
  const shopId = await id();
  await db.query(
    `INSERT INTO "Shop" (id, "ownerId", "applicationId", slug, name, district, biography, "updatedAt")
     VALUES ($1, $2, $3, $4, 'Shop', 'Kandy', 'bio', now())`,
    [shopId, ownerId, applicationId, `shop-${shopId}`],
  );
  return shopId;
}

async function insertProduct(shopId: string) {
  const productId = await id();
  await db.query(`INSERT INTO "Product" (id, "shopId", slug, "updatedAt") VALUES ($1, $2, $3, now())`, [
    productId,
    shopId,
    `p-${productId}`,
  ]);
  return productId;
}

const insertVariant = (shopId: string, productId: string, sku = "SKU-1") =>
  db.query(
    `INSERT INTO "Variant" (id, "shopId", "productId", sku, "updatedAt") VALUES (gen_random_uuid(), $1, $2, $3, now())`,
    [shopId, productId, sku],
  );

describe("05 DBM01 migrations produce the custom rules", () => {
  it("has every CHECK constraint, partial unique index and trigger named in prisma/sql/rules.sql", async () => {
    const sql = readFileSync("prisma/sql/rules.sql", "utf8");
    const constraints = [...sql.matchAll(/ADD CONSTRAINT "([^"]+)"/g)].map((m) => m[1]);
    const indexes = [...sql.matchAll(/CREATE UNIQUE INDEX "([^"]+)"/g)].map((m) => m[1]);
    const triggers = [...sql.matchAll(/CREATE TRIGGER "([^"]+)"/g)].map((m) => m[1]);
    expect(constraints.length).toBeGreaterThan(20);

    const have = async (q: string) => new Set((await db.query<{ n: string }>(q)).rows.map((r) => r.n));
    const dbConstraints = await have(`SELECT conname AS n FROM pg_constraint`);
    const dbIndexes = await have(`SELECT indexname AS n FROM pg_indexes WHERE schemaname = 'public'`);
    const dbTriggers = await have(`SELECT tgname AS n FROM pg_trigger WHERE NOT tgisinternal`);

    expect(constraints.filter((c) => !dbConstraints.has(c))).toEqual([]);
    expect(indexes.filter((i) => !dbIndexes.has(i))).toEqual([]);
    expect(triggers.filter((t) => !dbTriggers.has(t))).toEqual([]);
    expect(dbConstraints.has("Variant_shop_product_fkey")).toBe(true);
  });
});

describe("05 DD08 / 03 DB03 tenant boundaries in references", () => {
  it("rejects a variant whose shop differs from its product's shop", async () => {
    const code = await inRollback(async () => {
      const owner = await insertUser();
      const shopA = await insertShop(owner);
      const shopB = await insertShop(await insertUser());
      const productOfA = await insertProduct(shopA);
      await insertVariant(shopB, productOfA);
    });
    expect(code).toBe("23503"); // foreign_key_violation
  });

  it("accepts the same variant in its own shop (positive control)", async () => {
    const code = await inRollback(async () => {
      const shop = await insertShop(await insertUser());
      await insertVariant(shop, await insertProduct(shop));
    });
    expect(code).toBeNull();
  });

  it("scopes SKU uniqueness to the shop", async () => {
    const code = await inRollback(async () => {
      const shopA = await insertShop(await insertUser());
      const shopB = await insertShop(await insertUser());
      await insertVariant(shopA, await insertProduct(shopA), "LAMP-1");
      await insertVariant(shopB, await insertProduct(shopB), "LAMP-1"); // allowed: other tenant
      await insertVariant(shopA, await insertProduct(shopA), "LAMP-1"); // duplicate in same shop
    });
    expect(code).toBe("23505"); // unique_violation
  });
});

describe("05 DD04 / 03 DB04 validity checks", () => {
  it("rejects an unknown locale and a version below 1", async () => {
    expect(await inRollback(() => insertUser({ locale: "fr" }))).toBe("23514");
    expect(await inRollback(() => insertUser({ version: 0 }))).toBe("23514");
  });

  it("rejects platform grants outside the allowlist", async () => {
    const code = await inRollback(async () => {
      const user = await insertUser();
      await db.query(
        `INSERT INTO "PlatformGrant" (id, "userId", "grant", "updatedAt") VALUES (gen_random_uuid(), $1, 'superpowers', now())`,
        [user],
      );
    });
    expect(code).toBe("23514"); // check_violation
  });

  it("allows only one primary active address per user", async () => {
    const code = await inRollback(async () => {
      const user = await insertUser();
      const address = `INSERT INTO "Address" (id, "userId", recipient, phone, line1, city, district, postcode, "primary", "updatedAt")
        VALUES (gen_random_uuid(), $1, 'R', '+94770000000', 'L1', 'Kandy', 'Kandy', '20000', true, now())`;
      await db.query(address, [user]);
      await db.query(address, [user]);
    });
    expect(code).toBe("23505");
  });

  it("keeps the audit log append-only", async () => {
    const code = await inRollback(async () => {
      await db.query(
        `INSERT INTO "Audit" (id, scope, resource, action, "traceId", result) VALUES (gen_random_uuid(), 'platform', 'user', 'grant', 't', 'ok')`,
      );
      await db.query(`UPDATE "Audit" SET result = 'tampered'`);
    });
    expect(code).not.toBeNull();
  });
});

// ── M2 identity and tenancy rules (migration 20261220000400_m2_identity_tenancy) ──

async function insertApplication(userId: string) {
  const applicationId = await id();
  await db.query(
    `INSERT INTO "Application" (id, "userId", business, district, contact, story, "updatedAt")
     VALUES ($1, $2, 'Brass Co', 'Kandy', 'contact', 'story', now())`,
    [applicationId, userId],
  );
  return applicationId;
}

const insertMembership = (shopId: string, userId: string, role: string) =>
  db.query(
    `INSERT INTO "Membership" (id, "shopId", "userId", role, "updatedAt") VALUES (gen_random_uuid(), $1, $2, $3, now())`,
    [shopId, userId, role],
  );

const insertDecision = (applicationId: string, reviewerId: string, decision = "UNDER_REVIEW") =>
  db.query(
    `INSERT INTO "Decision" (id, "applicationId", "reviewerId", decision, reason, "updatedAt")
     VALUES (gen_random_uuid(), $1, $2, $3, 'reason', now())`,
    [applicationId, reviewerId, decision],
  );

const insertInvitation = (shopId: string, email: string) =>
  db.query(
    `INSERT INTO "Invitation" (id, "shopId", email, digest, grants, expires, "updatedAt")
     VALUES (gen_random_uuid(), $1, $2, gen_random_uuid()::text, '[]', now() + interval '7 days', now())`,
    [shopId, email],
  );

describe("M2 A077 / ADR-017 one owner per shop", () => {
  it("rejects a second OWNER membership in the same shop", async () => {
    const code = await inRollback(async () => {
      const owner = await insertUser();
      const shop = await insertShop(owner);
      await insertMembership(shop, owner, "OWNER");
      await insertMembership(shop, await insertUser(), "OWNER");
    });
    expect(code).toBe("23505");
  });

  it("allows one owner and several staff (positive control)", async () => {
    const code = await inRollback(async () => {
      const owner = await insertUser();
      const shop = await insertShop(owner);
      await insertMembership(shop, owner, "OWNER");
      await insertMembership(shop, await insertUser(), "STAFF");
      await insertMembership(shop, await insertUser(), "STAFF");
    });
    expect(code).toBeNull();
  });

  it("rejects roles and states outside the allowlist", async () => {
    expect(
      await inRollback(async () => {
        const owner = await insertUser();
        await insertMembership(await insertShop(owner), owner, "ADMIN");
      }),
    ).toBe("23514");
    expect(await inRollback(() => insertUser({ state: "GODMODE" }))).toBe("23514");
  });
});

describe("M2 A080 applications cannot be reviewed by their applicant", () => {
  it("rejects a decision whose reviewer is the applicant", async () => {
    const code = await inRollback(async () => {
      const applicant = await insertUser();
      await insertDecision(await insertApplication(applicant), applicant);
    });
    expect(code).toBe("23514");
  });

  it("accepts a decision by another reviewer (positive control)", async () => {
    const code = await inRollback(async () => {
      await insertDecision(await insertApplication(await insertUser()), await insertUser(), "APPROVE");
    });
    expect(code).toBeNull();
  });

  it("rejects an unknown decision value", async () => {
    const code = await inRollback(async () => {
      await insertDecision(await insertApplication(await insertUser()), await insertUser(), "RUBBER_STAMP");
    });
    expect(code).toBe("23514");
  });

  it("keeps decision history append-only", async () => {
    const code = await inRollback(async () => {
      await insertDecision(await insertApplication(await insertUser()), await insertUser(), "REJECT");
      await db.query(`UPDATE "Decision" SET decision = 'APPROVE'`);
    });
    expect(code).not.toBeNull();
    const deleted = await inRollback(async () => {
      await insertDecision(await insertApplication(await insertUser()), await insertUser(), "REJECT");
      await db.query(`DELETE FROM "Decision"`);
    });
    expect(deleted).not.toBeNull();
  });
});

describe("M2 ADR-014 session assurance", () => {
  it("accepts PASSWORD and MFA and rejects anything else", async () => {
    const insertSession = async (assurance: string) => {
      const user = await insertUser();
      await db.query(
        `INSERT INTO "Session" (id, "userId", token, expires, assurance, "updatedAt")
         VALUES (gen_random_uuid(), $1, gen_random_uuid()::text, now() + interval '1 day', $2, now())`,
        [user, assurance],
      );
    };
    expect(await inRollback(() => insertSession("MFA"))).toBeNull();
    expect(await inRollback(() => insertSession("ROOT"))).toBe("23514");
  });

  it("allows one two-factor enrolment per user (ADR-015)", async () => {
    const code = await inRollback(async () => {
      const user = await insertUser();
      const enrol = `INSERT INTO "TwoFactor" (id, "userId", secret, "backupCodes", "updatedAt")
        VALUES (gen_random_uuid(), $1, 'encrypted', 'encrypted', now())`;
      await db.query(enrol, [user]);
      await db.query(enrol, [user]);
    });
    expect(code).toBe("23505");
  });
});

describe("M2 owner requirement 6 / D3 evidence stays private", () => {
  const insertMedia = (ownerId: string, purpose: string, visibility: string) =>
    db.query(
      `INSERT INTO "Media" (id, "ownerId", purpose, "objectKey", mime, checksum, visibility, "updatedAt")
       VALUES (gen_random_uuid(), $1, $2, gen_random_uuid()::text, 'application/pdf', 'sha256', $3, now())`,
      [ownerId, purpose, visibility],
    );

  it("rejects public evidence", async () => {
    expect(await inRollback(async () => insertMedia(await insertUser(), "EVIDENCE", "PUBLIC"))).toBe("23514");
  });

  it("accepts private evidence (positive control) and rejects unknown states", async () => {
    expect(await inRollback(async () => insertMedia(await insertUser(), "EVIDENCE", "PRIVATE"))).toBeNull();
    expect(await inRollback(async () => insertMedia(await insertUser(), "EVIDENCE", "SECRET"))).toBe("23514");
  });
});

describe("M2 A074 invitations", () => {
  it("allows one open invitation per shop and email", async () => {
    const code = await inRollback(async () => {
      const shop = await insertShop(await insertUser());
      await insertInvitation(shop, "staff@example.invalid");
      await insertInvitation(shop, "staff@example.invalid");
    });
    expect(code).toBe("23505");
  });

  it("allows a new invitation once the earlier one is withdrawn, and in another shop", async () => {
    const code = await inRollback(async () => {
      const shop = await insertShop(await insertUser());
      await insertInvitation(shop, "staff@example.invalid");
      await db.query(`UPDATE "Invitation" SET withdrawn = now() WHERE "shopId" = $1`, [shop]);
      await insertInvitation(shop, "staff@example.invalid");
      await insertInvitation(await insertShop(await insertUser()), "staff@example.invalid");
    });
    expect(code).toBeNull();
  });

  it("stores invitation emails in lower case only", async () => {
    const code = await inRollback(async () => {
      await insertInvitation(await insertShop(await insertUser()), "Staff@Example.invalid");
    });
    expect(code).toBe("23514");
  });
});
