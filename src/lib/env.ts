import "server-only";
import { z } from "zod";

/**
 * Server environment, validated once at startup. Never import this from client components.
 * Optional providers (R2, Resend, Sentry) are enabled when their variables are present.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.url().default("http://localhost:3000"),
  /**
   * Where this build runs (ADR-018, X27). Unset means "production" for a production build and
   * "development" otherwise. "test" (CI browser runs of a production build) is accepted only on a
   * loopback APP_URL, so a real deployment can never claim to be a test.
   */
  DEPLOYMENT_ENV: z.enum(["development", "test", "staging", "production"]).optional(),

  // Neon: pooled URL for the app, direct URL for migrations (prisma.config.ts).
  DATABASE_URL: z.string().min(1),
  DIRECT_URL: z.string().min(1).optional(),

  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url().optional(),

  // Simulation and demo switches (spec p.13: disabled in real commerce).
  PAYMENT_SIMULATION: z.stringbool().default(true),
  DEMO_ACCESS: z.stringbool().default(false),
  RESERVATION_MINUTES: z.coerce.number().int().positive().default(15),

  // Privileged consoles (ADR-020, owner requirement 9). Off by default; never enabled for production
  // without the owner's explicit approval.
  PLATFORM_CONSOLE_ENABLED: z.stringbool().default(false),

  // Private seller evidence (ADR-015/requirement 6). "local" stores files on disk outside public/
  // for development and CI; "r2" uses the private Cloudflare R2 bucket once provisioned.
  EVIDENCE_STORAGE: z.enum(["local", "r2"]).default("local"),
  EVIDENCE_DIR: z.string().default(".data/evidence"),

  // Cloudflare R2 (milestone 3).
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().optional(),
  R2_PUBLIC_URL: z.url().optional(),

  // Email (ADR-018). console: development log sink; capture: JSON files in MAIL_CAPTURE_DIR for
  // browser tests (never delivered); resend: real delivery (hosted config pending owner, D10).
  MAIL_TRANSPORT: z.enum(["console", "capture", "resend"]).optional(),
  MAIL_CAPTURE_DIR: z.string().default(".data/mail"),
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
  const data = parsed.data;
  const deployment = deploymentEnv(data);
  // A production build may only call itself "test" or "development" on a loopback address, so a real
  // deployment cannot opt out of the production requirements below (X27).
  const nonProductionLabel = deployment === "test" || (deployment === "development" && data.NODE_ENV === "production");
  if (nonProductionLabel && !isLoopback(data.APP_URL)) {
    throw new Error(`DEPLOYMENT_ENV=${deployment} is only allowed with a loopback APP_URL.`);
  }
  if ((data.NODE_ENV === "production" || deployment === "production") && data.DEMO_ACCESS) {
    throw new Error("DEMO_ACCESS must be disabled in production.");
  }
  if (deployment === "production" && mailTransport(data) !== "resend") {
    throw new Error("MAIL_TRANSPORT must be resend in production.");
  }
  if (mailTransport(data) === "resend" && !data.RESEND_API_KEY) {
    throw new Error("RESEND_API_KEY is required for MAIL_TRANSPORT=resend.");
  }
  if (deployment === "production" && data.EVIDENCE_STORAGE !== "r2") {
    throw new Error("EVIDENCE_STORAGE must be r2 in production.");
  }
  cached = data;
  return cached;
}

/** Effective deployment environment (ADR-018): an unset value never weakens a production build. */
export function deploymentEnv(e: Pick<Env, "NODE_ENV" | "DEPLOYMENT_ENV">): NonNullable<Env["DEPLOYMENT_ENV"]> {
  return e.DEPLOYMENT_ENV ?? (e.NODE_ENV === "production" ? "production" : "development");
}

/** Mail transport: explicit setting, else Resend when a key is present, else the console sink. */
export function mailTransport(e: Pick<Env, "MAIL_TRANSPORT" | "RESEND_API_KEY">): NonNullable<Env["MAIL_TRANSPORT"]> {
  return e.MAIL_TRANSPORT ?? (e.RESEND_API_KEY ? "resend" : "console");
}

function isLoopback(url: string): boolean {
  const host = new URL(url).hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}
