import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

/** Repository-level checks for structure and naming rules that would otherwise rest on review alone. */
const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

function filesUnder(dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const path = join(dir, name);
    return statSync(join(root, path)).isDirectory() ? filesUnder(path) : [path];
  });
}

const sourceFiles = filesUnder("src").filter((f) => /\.(ts|tsx)$/.test(f) && !f.includes(`${sep}generated${sep}`));

describe("02 FS03: shared code is limited to named modules with real consumers", () => {
  it("has no catch-all helper folders", () => {
    const dirs = new Set(sourceFiles.map((f) => f.split(sep).slice(0, -1)).flat());
    for (const name of ["utils", "helpers", "common", "misc", "shared"]) expect(dirs.has(name), name).toBe(false);
  });

  it("keeps src/lib/utils.ts to the single shadcn class helper", () => {
    expect([...read("src/lib/utils.ts").matchAll(/export (?:function|const) (\w+)/g)].map((m) => m[1])).toEqual(["cn"]);
  });

  // Tested building blocks written ahead of their first caller. FS03 stays Partially Implemented until
  // this list is empty; remove an entry in the commit that adds its consumer.
  const awaitingConsumer: Record<string, string> = {
    "src/lib/domain/wire.ts": "M2 forms",
    "src/lib/security/redirect.ts": "M2 sign-in return paths",
    "src/lib/security/upload.ts": "M3 media uploads",
    "src/lib/money.ts": "M4 checkout totals",
    "src/lib/security/csv.ts": "M5 exports",
    "src/lib/audit/index.ts": "M2 Phase 3 identity events",
    "src/lib/idempotency.ts": "M2 Phase 3 identity writes",
    "src/lib/outbox-runner.ts": "M2 Phase 3 auth mail",
    "src/lib/security/csrf.ts": "M2 Phase 3 identity writes",
  };

  it("imports every shared src/lib module from somewhere else in the app, apart from the named exceptions", () => {
    const shared = sourceFiles.filter((f) => f.startsWith(`src${sep}lib${sep}`) && !f.endsWith(".test.ts"));
    const consumers = sourceFiles.filter((f) => !f.endsWith(".test.ts"));
    const unused = shared.filter((file) => {
      const spec = `@/${relative("src", file)
        .split(sep)
        .join("/")
        .replace(/\.tsx?$/, "")}`;
      return !consumers.some((other) => other !== file && read(other).includes(`"${spec}"`));
    });
    expect(unused.map((f) => f.split(sep).join("/")).sort()).toEqual(Object.keys(awaitingConsumer).sort());
  });
});

describe("01 CODE02: each domain module has one policy, service and repository", () => {
  const modules = readdirSync(join(root, "src/modules"));
  it.each(modules)("%s", (name) => {
    const files = readdirSync(join(root, "src/modules", name)).filter(
      (f) => statSync(join(root, "src/modules", name, f)).isFile() && !f.endsWith(".test.ts"),
    );
    expect(files.sort()).toEqual(["policy.ts", "repository.ts", "service.ts"]);
  });
});

describe("05 DD03: one naming style and UUID keys across the schema", () => {
  const schema = read("prisma/schema.prisma");
  const models = [...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].map((m) => ({ name: m[1], body: m[2] }));

  it("finds the models", () => expect(models.length).toBeGreaterThan(50));

  it("names models in singular PascalCase without table remapping", () => {
    for (const { name, body } of models) {
      expect(name, name).toMatch(/^[A-Z][A-Za-z0-9]*$/);
      expect(body, name).not.toMatch(/@@map\(/);
    }
  });

  it("names fields in camelCase", () => {
    for (const { name, body } of models) {
      for (const line of body.split("\n")) {
        const field = line.trim().match(/^(\w+)\s+\S/)?.[1];
        if (!field || line.trim().startsWith("@@") || line.trim().startsWith("//")) continue;
        expect(field, `${name}.${field}`).toMatch(/^[a-z][A-Za-z0-9]*$/);
      }
    }
  });

  it("uses a database-generated UUID for every single-column primary key", () => {
    for (const { name, body } of models) {
      const id = body.split("\n").find((l) => /\s@id(\s|$)/.test(l));
      if (!id) {
        expect(body, `${name} has a composite key`).toMatch(/@@id\(/);
        continue;
      }
      expect(id, name).toMatch(/String\s+@id @default\(uuid\(\)\) @db\.Uuid/);
    }
  });
});
