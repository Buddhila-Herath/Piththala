import "server-only";
import { z } from "zod";

/**
 * Server environment, validated once at startup. Never import this from client components.
 * Optional providers (R2, Resend, Sentry) are enabled when their variables are present.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.url().default("http://localhost:3000"),

  // Neon: pooled URL for the app, direct URL for migrations (prisma.config.ts).
  DATABASE_URL: z.string().min(1),
  DIRECT_URL: z.string().min(1).optional(),

  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url().optional(),

  // Simulation and demo switches (spec p.13: disabled in real commerce).
  PAYMENT_SIMULATION: z.stringbool().default(true),
  DEMO_ACCESS: z.stringbool().default(false),
  RESERVATION_MINUTES: z.coerce.number().int().positive().default(15),

  // Cloudflare R2 (milestone 3).
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().optional(),
  R2_PUBLIC_URL: z.url().optional(),

  // Email (milestone 2). Without a key, mail goes to the console sink.
  RESEND_API_KEY: z.string().optional(),
  MAIL_FROM: z.string().default("Piththala <onboarding@resend.dev>"),

  SENTRY_DSN: z.url().optional(),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

export function env(): Env {
  if (cached) return cached;
  // Blank lines copied from .env.example (e.g. `SENTRY_DSN=`) mean "not set", not "invalid".
  const source = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== undefined && v.trim() !== ""));
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Invalid environment configuration: ${fields}. See .env.example.`);
  }
  if (parsed.data.NODE_ENV === "production" && parsed.data.DEMO_ACCESS) {
    throw new Error("DEMO_ACCESS must be disabled in production.");
  }
  cached = parsed.data;
  return cached;
}
