import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** 11 UX09 / 08 FORM11: every UI string exists in English, Sinhala and Tamil, and none is empty. */
type Tree = { [key: string]: string | Tree };
const load = (locale: string): Tree => JSON.parse(readFileSync(`messages/${locale}.json`, "utf8"));
const flatten = (tree: Tree, prefix = ""): Record<string, string> =>
  Object.entries(tree).reduce<Record<string, string>>((acc, [k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    return typeof v === "string" ? { ...acc, [key]: v } : { ...acc, ...flatten(v, key) };
  }, {});

const en = flatten(load("en"));

describe("11 UX09 translations", () => {
  for (const locale of ["si", "ta"]) {
    it(`${locale} has exactly the English keys`, () => {
      const other = flatten(load(locale));
      expect(Object.keys(other).sort()).toEqual(Object.keys(en).sort());
    });

    it(`${locale} has no empty strings and keeps placeholders`, () => {
      const other = flatten(load(locale));
      for (const [key, value] of Object.entries(other)) {
        expect(value.trim(), key).not.toBe("");
        const placeholders = (s: string) => (s.match(/\{[a-zA-Z]+\}/g) ?? []).sort();
        expect(placeholders(value), key).toEqual(placeholders(en[key]));
      }
    });
  }

  it("error message keys used by the API contract exist in every locale", () => {
    for (const code of [
      "unauthenticated",
      "forbidden",
      "not_found",
      "conflict",
      "validation",
      "rate_limited",
      "internal",
    ]) {
      expect(en).toHaveProperty(`errors.${code}`);
    }
  });
});
