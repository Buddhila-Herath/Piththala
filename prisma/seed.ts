/**
 * Deterministic fictional seed (spec p.13 "Local": fictional fixtures, deterministic seeds).
 * Refuses to run in production. All people, shops and products are invented.
 *
 * Creates: platform markup policy (1,000 bps), categories with si/ta names, two approved shops
 * (A and B, used for isolation tests), a buyer, and the worked-example products from spec p.7.
 * Demo sign-in requires SEED_DEMO_PASSWORD; without it, demo users are created without credentials.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { hash } from "@node-rs/argon2";
import { PrismaClient } from "../src/generated/prisma/client";

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to seed a production environment.");
  process.exit(1);
}

const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL / DIRECT_URL is not set");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

// Fixed UUIDs keep the seed deterministic and idempotent.
const id = (n: number) => `00000000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;
const ID = {
  system: id(1),
  buyer: id(2),
  ownerA: id(3),
  ownerB: id(4),
  appA: id(10),
  appB: id(11),
  shopA: id(20),
  shopB: id(21),
  policy: id(30),
  catLamps: id(40),
  catBowls: id(41),
  catRitual: id(42),
  catDecor: id(43),
  prodLamp: id(50),
  prodBowl: id(51),
  revLamp: id(60),
  revBowl: id(61),
  varLamp: id(70),
  varBowl: id(71),
};

async function main() {
  const password = process.env.SEED_DEMO_PASSWORD;
  const passwordHash = password
    ? await hash(password, { memoryCost: 19_456, timeCost: 2, parallelism: 1, outputLen: 32 })
    : null;

  const people = [
    { id: ID.system, email: "system@piththala.invalid", name: "Piththala System" },
    { id: ID.buyer, email: "buyer@demo.piththala.invalid", name: "Nimali Perera (demo buyer)" },
    { id: ID.ownerA, email: "shop-a@demo.piththala.invalid", name: "Kasun Silva (demo Shop A)" },
    { id: ID.ownerB, email: "shop-b@demo.piththala.invalid", name: "Tharshini Raj (demo Shop B)" },
  ];
  for (const p of people) {
    await db.user.upsert({
      where: { id: p.id },
      update: {},
      create: { ...p, emailVerified: true },
    });
    if (passwordHash && p.id !== ID.system) {
      await db.identity.upsert({
        where: { provider_subject: { provider: "credential", subject: p.id } },
        update: { password: passwordHash },
        create: { userId: p.id, provider: "credential", subject: p.id, password: passwordHash },
      });
    }
  }

  await db.markupPolicy.upsert({
    where: { id: ID.policy },
    update: {},
    create: {
      id: ID.policy,
      rate: 1_000,
      effective: new Date("2026-01-01T00:00:00Z"),
      actorId: ID.system,
      reason: "Default 10% platform markup (spec p.7)",
    },
  });

  const categories = [
    { id: ID.catLamps, slug: "lamps", name: "Lamps", sort: 1, si: "පහන්", ta: "விளக்குகள்" },
    { id: ID.catBowls, slug: "bowls", name: "Bowls", sort: 2, si: "බඳුන්", ta: "கிண்ணங்கள்" },
    { id: ID.catRitual, slug: "ritual", name: "Ritual pieces", sort: 3, si: "පූජා භාණ්ඩ", ta: "வழிபாட்டுப் பொருட்கள்" },
    { id: ID.catDecor, slug: "decor", name: "Decor", sort: 4, si: "අලංකරණ", ta: "அலங்காரம்" },
  ];
  for (const c of categories) {
    await db.category.upsert({
      where: { id: c.id },
      update: {},
      create: { id: c.id, slug: c.slug, name: c.name, sort: c.sort, active: true },
    });
    for (const locale of ["si", "ta"] as const) {
      await db.translation.upsert({
        where: { resource_entityId_locale_field: { resource: "category", entityId: c.id, locale, field: "name" } },
        update: { text: c[locale] },
        create: { resource: "category", entityId: c.id, locale, field: "name", text: c[locale] },
      });
    }
  }

  const shops = [
    {
      app: ID.appA,
      shop: ID.shopA,
      owner: ID.ownerA,
      slug: "shop-a-brassworks",
      name: "Shop A Brassworks",
      district: "Kandy",
    },
    {
      app: ID.appB,
      shop: ID.shopB,
      owner: ID.ownerB,
      slug: "shop-b-foundry",
      name: "Shop B Foundry",
      district: "Jaffna",
    },
  ];
  for (const s of shops) {
    await db.application.upsert({
      where: { id: s.app },
      update: {},
      create: {
        id: s.app,
        userId: s.owner,
        business: s.name,
        district: s.district,
        contact: "+94 00 000 0000",
        story: "Fictional workshop for development and isolation tests.",
        state: "APPROVED",
        submitted: new Date("2026-01-02T00:00:00Z"),
      },
    });
    await db.shop.upsert({
      where: { id: s.shop },
      update: {},
      create: {
        id: s.shop,
        ownerId: s.owner,
        applicationId: s.app,
        slug: s.slug,
        name: s.name,
        district: s.district,
        biography: "Fictional workshop for development and isolation tests.",
        state: "ACTIVE",
      },
    });
    await db.membership.upsert({
      where: { shopId_userId: { shopId: s.shop, userId: s.owner } },
      update: {},
      create: { shopId: s.shop, userId: s.owner, role: "OWNER" },
    });
    await db.shippingRule.upsert({
      where: {
        shopId_district_method_effective: {
          shopId: s.shop,
          district: "Colombo",
          method: "STANDARD",
          effective: new Date("2026-01-01T00:00:00Z"),
        },
      },
      update: {},
      create: {
        shopId: s.shop,
        district: "Colombo",
        method: "STANDARD",
        charge: s.shop === ID.shopA ? 50_000n : 30_000n, // LKR 500 / 300 (spec p.7)
        days: 3,
        effective: new Date("2026-01-01T00:00:00Z"),
        active: true,
      },
    });
  }

  // Worked example (spec p.7): Shop A lamp base LKR 10,000; Shop B bowl base LKR 2,000.
  const products = [
    {
      prod: ID.prodLamp,
      rev: ID.revLamp,
      variant: ID.varLamp,
      shop: ID.shopA,
      cat: ID.catLamps,
      slug: "kandyan-oil-lamp",
      title: "Kandyan oil lamp",
      sku: "A-LAMP-01",
      base: 1_000_000n,
      qty: 5,
    },
    {
      prod: ID.prodBowl,
      rev: ID.revBowl,
      variant: ID.varBowl,
      shop: ID.shopB,
      cat: ID.catBowls,
      slug: "hammered-offering-bowl",
      title: "Hammered offering bowl",
      sku: "B-BOWL-01",
      base: 200_000n,
      qty: 12,
    },
  ];
  for (const p of products) {
    await db.product.upsert({
      where: { id: p.prod },
      update: {},
      create: { id: p.prod, shopId: p.shop, slug: p.slug, state: "DRAFT" },
    });
    await db.revision.upsert({
      where: { id: p.rev },
      update: {},
      create: {
        id: p.rev,
        productId: p.prod,
        categoryId: p.cat,
        number: 1,
        title: p.title,
        description: "Fictional demo listing.",
        material: "Brass",
        brassType: "Cast",
        finish: "Polished",
        dimensions: { widthMm: 120, heightMm: 300, depthMm: 120 },
        weightGrams: 900,
        care: "Wipe with a dry cloth.",
        origin: "Sri Lanka",
        leadDays: 2,
        state: "PUBLISHED",
      },
    });
    await db.product.update({ where: { id: p.prod }, data: { state: "PUBLISHED", publishedId: p.rev } });
    await db.variant.upsert({
      where: { id: p.variant },
      update: {},
      create: { id: p.variant, productId: p.prod, shopId: p.shop, sku: p.sku, active: true },
    });
    await db.offer.upsert({
      where: { revisionId_variantId: { revisionId: p.rev, variantId: p.variant } },
      update: {},
      create: { revisionId: p.rev, variantId: p.variant, options: [], base: p.base, mode: "FINITE" },
    });
    await db.stock.upsert({
      where: { variantId_windowStart: { variantId: p.variant, windowStart: new Date("1970-01-01T00:00:00Z") } },
      update: {},
      create: { variantId: p.variant, windowStart: new Date("1970-01-01T00:00:00Z"), capacity: p.qty, low: 2 },
    });
  }

  console.log(`Seed complete. Demo sign-in ${passwordHash ? "enabled" : "disabled (set SEED_DEMO_PASSWORD)"}.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
