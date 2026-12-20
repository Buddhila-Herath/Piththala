import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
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
      include: ["src/lib/**/*.ts"],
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
