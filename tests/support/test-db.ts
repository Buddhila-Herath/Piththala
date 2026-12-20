/**
 * Prisma client for DB-backed module tests (05). Refuses anything but a local database, like the
 * integrity suite, so these tests can never touch Neon or production.
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

export function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL ?? "";
  if (!/^postgres(ql)?:\/\/[^@]*@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) {
    throw new Error("TEST_DATABASE_URL must point at a local disposable database (see npm run test:db).");
  }
  return url;
}

export function testPrisma(): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: testDatabaseUrl(), max: 8 }) });
}

/** A unique prefix so concurrent or repeated runs never collide on keys. */
export const runId = () => `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
