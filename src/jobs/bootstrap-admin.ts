/**
 * One-time protected operator command (spec p.2): grants the first Super-admin.
 *
 *   npm run bootstrap:admin -- you@example.com
 *
 * The account must already exist (sign up first) and have a verified email. Refuses if any
 * Super-admin already exists, so it cannot be used to escalate later (03-security-mechanism.md A10, P17).
 * The action is written to the Audit table.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { z } from "zod";
import { PrismaClient } from "../generated/prisma/client";

async function main() {
  const email = z.email().parse(process.argv[2]?.trim().toLowerCase());
  const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL / DIRECT_URL is not set");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

  try {
    await db.$transaction(
      async (tx) => {
        const existing = await tx.platformGrant.count({ where: { grant: "root" } });
        if (existing > 0) throw new Error("A Super-admin already exists. Use the Users and grants console instead.");

        const user = await tx.user.findUnique({ where: { email } });
        if (!user) throw new Error("No account with that email. Sign up first, then rerun.");
        if (!user.emailVerified) throw new Error("Verify the account's email first.");
        if (user.state !== "ACTIVE") throw new Error("Account is not active.");

        await tx.platformGrant.create({ data: { userId: user.id, grant: "root" } });
        await tx.user.update({
          where: { id: user.id },
          data: { mfaRequired: true, sessionVersion: { increment: 1 }, version: { increment: 1 } },
        });
        await tx.audit.create({
          data: {
            actorId: null,
            scope: "platform",
            resource: "PlatformGrant",
            resourceId: user.id,
            action: "BOOTSTRAP_SUPER_ADMIN",
            reason: "One-time operator bootstrap",
            requestId: `cli-${crypto.randomUUID()}`,
            result: "ALLOWED",
          },
        });
      },
      { isolationLevel: "Serializable" },
    );
    console.log("Super-admin granted. MFA enrollment will be required at next sign-in.");
  } finally {
    await db.$disconnect();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
