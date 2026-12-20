import { defineConfig } from "vitest/config";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export default defineConfig({
  // 09 QA09: two Vitest processes sharing node_modules/.vite/vitest load mismatched runner modules and
  // every suite fails with "reading 'config'". A cache per process removes the shared state.
  cacheDir: join(tmpdir(), "piththala-vitest", String(process.pid)),
  resolve: {
    tsconfigPaths: true,
    alias: { "server-only": fileURLToPath(new URL("./tests/support/server-only.ts", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/unit/**/*.test.ts"],
    exclude: ["tests/e2e/**", "tests/db/**", "node_modules/**"],
    // 09 QA03: branch coverage of the pure, high-risk logic. Thresholds guard against regressions;
    // they are a floor for review, not proof that assertions are meaningful.
    coverage: {
      provider: "v8",
      include: ["src/lib/**/*.ts", "src/i18n/locale-path.ts"],
      exclude: [
        "src/lib/**/*.test.ts",
        "src/lib/db.ts",
        "src/lib/auth.ts",
        "src/lib/utils.ts",
        "src/lib/authz/page-guard.ts",
      ],
      reporter: ["text-summary", "json-summary", "html"],
      thresholds: { lines: 80, branches: 75 },
    },
  },
});
