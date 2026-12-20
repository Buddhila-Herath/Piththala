/**
 * catalog repository — data access only. Every function takes a transaction-scoped client (Tx) and an
 * explicit owner or shop scope in its WHERE clause (spec p.1 "Repositories").
 */
import type { PrismaClient } from "@/generated/prisma/client";
import type { Tx } from "@/lib/db";

type Client = Tx | PrismaClient;

/**
 * Public read: only active categories, counting products that are PUBLISHED, have a published
 * revision in this category, and belong to an ACTIVE shop (spec p.9 "Only an approved revision of an
 * active shop is public"). Counts are bounded to direct children for milestone 1.
 */
export async function activeTopCategories(client: Client, locale: string) {
  const rows = await client.category.findMany({
    where: { active: true, parentId: null },
    orderBy: [{ sort: "asc" }, { id: "asc" }],
    take: 24,
    select: {
      id: true,
      slug: true,
      name: true,
      _count: {
        select: {
          revisions: {
            where: { publishedOf: { is: { state: "PUBLISHED", shop: { state: "ACTIVE" } } } },
          },
        },
      },
    },
  });

  const translations =
    locale === "en" || rows.length === 0
      ? []
      : await client.translation.findMany({
          where: { resource: "category", field: "name", locale, entityId: { in: rows.map((r) => r.id) } },
          select: { entityId: true, text: true },
        });
  const names = new Map(translations.map((t) => [t.entityId, t.text]));

  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: names.get(r.id) ?? r.name,
    count: r._count.revisions,
  }));
}
