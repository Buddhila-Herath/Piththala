import { defineConfig } from "vitest/config";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** Database integration tests (05). Needs TEST_DATABASE_URL pointing at a local, migrated database. */
export default defineConfig({
  // 09 QA09: two Vitest processes sharing node_modules/.vite/vitest load mismatched runner modules and
  // every suite fails with "reading 'config'". A cache per process removes the shared state.
  cacheDir: join(tmpdir(), "piththala-vitest", String(process.pid)),
  resolve: {
    tsconfigPaths: true,
    // DB-backed module tests import server modules directly (idempotency, outbox, shared limiter).
    alias: { "server-only": fileURLToPath(new URL("./tests/support/server-only.ts", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["tests/db/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
