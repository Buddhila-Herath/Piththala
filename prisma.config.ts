import "dotenv/config";
import { defineConfig } from "prisma/config";

// Migrations and seeding use the DIRECT (non-pooled) Neon connection.
// The running app uses the pooled DATABASE_URL via the pg driver adapter (src/lib/db.ts).
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env["DIRECT_URL"] ?? process.env["DATABASE_URL"],
  },
});
