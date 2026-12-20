import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";
import type { Tx } from "@/lib/db";
import type { ServiceContext } from "@/lib/context";
import { redact } from "@/lib/audit/redact";

/**
 * Audit and security-event writers (spec p.12 "Audit"; 03 L01–L04; 07 ERR08).
 *
 * - Business audit rows are written with the same transaction client as the change they describe, so
 *   a change and its audit row commit or roll back together.
 * - Denials are written with the root client, outside the (failed) business transaction, so a refused
 *   attempt leaves a trace.
 * - before/after values pass through redact(): no secrets, masked contact details.
 */
type Client = PrismaClient | Tx;

export type AuditScope = "self" | "shop" | "platform" | "system";
/** Matches the value the bootstrap command already writes (src/jobs/bootstrap-admin.ts). */
export type AuditResult = "ALLOWED" | "DENIED" | "FAILED";

export interface AuditEntry {
  scope: AuditScope;
  resource: string;
  resourceId?: string | null;
  action: string;
  reason?: string | null;
  before?: unknown;
  after?: unknown;
  result?: AuditResult;
}

const asJson = (value: unknown) => (value === undefined ? undefined : (redact(value) as object));

export async function writeAudit(client: Client, ctx: Pick<ServiceContext, "actor" | "traceId">, entry: AuditEntry) {
  await client.audit.create({
    data: {
      actorId: ctx.actor.userId,
      scope: entry.scope,
      resource: entry.resource,
      resourceId: entry.resourceId ?? null,
      action: entry.action,
      reason: entry.reason ?? null,
      before: asJson(entry.before),
      after: asJson(entry.after),
      traceId: ctx.traceId,
      result: entry.result ?? "ALLOWED",
    },
  });
}

/** Security event kinds (spec p.12 "Security events"). Stable strings: dashboards and alerts key on them. */
export const SECURITY_EVENTS = [
  "SIGN_UP",
  "SIGN_IN",
  "SIGN_IN_FAILED",
  "SIGN_OUT",
  "EMAIL_VERIFIED",
  "PASSWORD_RESET_REQUESTED",
  "PASSWORD_RESET",
  "PASSWORD_CHANGED",
  "MFA_ENROLLED",
  "MFA_DISABLED",
  "MFA_CHALLENGE_FAILED",
  "MFA_RESET",
  "BACKUP_CODES_REGENERATED",
  "BACKUP_CODE_USED",
  "STEP_UP",
  "STEP_UP_FAILED",
  "SESSION_REVOKED",
  "RATE_LIMITED",
  "ACCESS_DENIED",
] as const;
export type SecurityEventKind = (typeof SECURITY_EVENTS)[number];
export type SecurityOutcome = "success" | "failure" | "denied";

export interface SecurityEventEntry {
  kind: SecurityEventKind;
  outcome: SecurityOutcome;
  traceId: string;
  userId?: string | null;
  /** HMAC of the normalized email (src/lib/security/keys.ts subjectDigest); never the email itself. */
  subjectDigest?: string | null;
}

export async function writeSecurityEvent(client: Client, entry: SecurityEventEntry) {
  await client.securityEvent.create({
    data: {
      userId: entry.userId ?? null,
      kind: entry.kind,
      outcome: entry.outcome,
      traceId: entry.traceId,
      subjectDigest: entry.subjectDigest ?? null,
    },
  });
}
