import { describe, expect, it, vi } from "vitest";
import { activeTopCategories } from "./repository";

/** 04 B02 (only required fields, bounded page size) and translated category names with fallback. */
function fakeClient(
  rows: { id: string; slug: string; name: string; count: number }[],
  translated: Record<string, string>,
) {
  const category = {
    findMany: vi.fn(async () =>
      rows.map((r) => ({ id: r.id, slug: r.slug, name: r.name, _count: { revisions: r.count } })),
    ),
  };
  const translation = {
    findMany: vi.fn(async () => Object.entries(translated).map(([entityId, text]) => ({ entityId, text }))),
  };
  return { client: { category, translation } as never, category, translation };
}

const rows = [
  { id: "c1", slug: "lamps", name: "Lamps", count: 3 },
  { id: "c2", slug: "bowls", name: "Bowls", count: 1 },
];

describe("catalog activeTopCategories", () => {
  it("B02: selects only the fields the page renders and caps the result at 24 rows", async () => {
    const { client, category } = fakeClient(rows, {});
    await activeTopCategories(client, "en");
    const args = (category.findMany.mock.calls[0] as unknown as [{ take: number; select: object }])[0];
    expect(args.take).toBe(24);
    expect(Object.keys(args.select).sort()).toEqual(["_count", "id", "name", "slug"]);
  });

  it("only lists active top-level categories counting published revisions of active shops", async () => {
    const { client, category } = fakeClient(rows, {});
    await activeTopCategories(client, "en");
    const args = (category.findMany.mock.calls[0] as unknown as [Record<string, unknown>])[0];
    expect(args.where).toEqual({ active: true, parentId: null });
    expect(JSON.stringify(args.select)).toContain('"state":"PUBLISHED","shop":{"state":"ACTIVE"}');
  });

  it("returns English names without a translation query", async () => {
    const { client, translation } = fakeClient(rows, {});
    const result = await activeTopCategories(client, "en");
    expect(translation.findMany).not.toHaveBeenCalled();
    expect(result).toEqual([
      { id: "c1", slug: "lamps", name: "Lamps", count: 3 },
      { id: "c2", slug: "bowls", name: "Bowls", count: 1 },
    ]);
  });

  it("uses the translated name and falls back to the original when a translation is missing", async () => {
    const { client, translation } = fakeClient(rows, { c1: "පහන්" });
    const result = await activeTopCategories(client, "si");
    expect(translation.findMany).toHaveBeenCalledWith({
      where: { resource: "category", field: "name", locale: "si", entityId: { in: ["c1", "c2"] } },
      select: { entityId: true, text: true },
    });
    expect(result.map((c) => c.name)).toEqual(["පහන්", "Bowls"]);
    expect(result.map((c) => c.slug)).toEqual(["lamps", "bowls"]);
  });

  it("skips the translation query when there are no categories", async () => {
    const { client, translation } = fakeClient([], {});
    expect(await activeTopCategories(client, "ta")).toEqual([]);
    expect(translation.findMany).not.toHaveBeenCalled();
  });
});
