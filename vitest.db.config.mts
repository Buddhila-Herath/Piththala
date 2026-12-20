import { defineConfig } from "vitest/config";

/** Database integration tests (05). Needs TEST_DATABASE_URL pointing at a local, migrated database. */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["tests/db/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
