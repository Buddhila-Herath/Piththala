-- AlterTable
ALTER TABLE "Media" ADD COLUMN     "deleteAfter" TIMESTAMPTZ(3),
ADD COLUMN     "deleted" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "SecurityEvent" ADD COLUMN     "subjectDigest" TEXT;

-- AlterTable
ALTER TABLE "Session" ADD COLUMN     "assuredAt" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "twoFactorEnabled" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "TwoFactor" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "userId" UUID NOT NULL,
    "secret" TEXT NOT NULL,
    "backupCodes" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT true,
    "failedVerificationCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMPTZ(3),

    CONSTRAINT "TwoFactor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RateLimit" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "lastRequest" BIGINT NOT NULL,

    CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RateBucket" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "resetAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "RateBucket_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TwoFactor_secret_idx" ON "TwoFactor"("secret");

-- CreateIndex
CREATE UNIQUE INDEX "TwoFactor_userId_key" ON "TwoFactor"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "RateLimit_key_key" ON "RateLimit"("key");

-- CreateIndex
CREATE UNIQUE INDEX "RateBucket_key_key" ON "RateBucket"("key");

-- CreateIndex
CREATE INDEX "RateBucket_resetAt_idx" ON "RateBucket"("resetAt");

-- CreateIndex
CREATE INDEX "SecurityEvent_kind_subjectDigest_createdAt_idx" ON "SecurityEvent"("kind", "subjectDigest", "createdAt");

-- AddForeignKey
ALTER TABLE "TwoFactor" ADD CONSTRAINT "TwoFactor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ══ M2 identity and tenancy rules (ADR-014, ADR-015, ADR-017; migration 20261220000400_m2_identity_tenancy) ══

-- ── Allowlisted states and roles (spec "Permitted choices", p.9 lifecycles) ──
ALTER TABLE "User"        ADD CONSTRAINT "User_state_chk"          CHECK ("state" IN ('ACTIVE', 'SUSPENDED', 'ARCHIVED'));
ALTER TABLE "Session"     ADD CONSTRAINT "Session_assurance_chk"   CHECK ("assurance" IN ('PASSWORD', 'MFA'));
ALTER TABLE "Membership"  ADD CONSTRAINT "Membership_role_chk"     CHECK ("role" IN ('OWNER', 'STAFF'));
ALTER TABLE "Membership"  ADD CONSTRAINT "Membership_state_chk"    CHECK ("state" IN ('ACTIVE', 'DISABLED'));
ALTER TABLE "Shop"        ADD CONSTRAINT "Shop_state_chk"          CHECK ("state" IN ('SETUP', 'ACTIVE', 'SUSPENDED'));
ALTER TABLE "Application" ADD CONSTRAINT "Application_state_chk"
  CHECK ("state" IN ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'REJECTED', 'WITHDRAWN'));
ALTER TABLE "Decision"    ADD CONSTRAINT "Decision_decision_chk"   CHECK ("decision" IN ('UNDER_REVIEW', 'APPROVE', 'CHANGES', 'REJECT'));
ALTER TABLE "Outbox"      ADD CONSTRAINT "Outbox_state_chk"        CHECK ("state" IN ('READY', 'LEASED', 'SENT', 'FAILED') AND "attempts" >= 0);
ALTER TABLE "Media"       ADD CONSTRAINT "Media_state_chk"         CHECK ("state" IN ('PENDING', 'CLEAN', 'APPROVED', 'REJECTED', 'DELETED'));
ALTER TABLE "Media"       ADD CONSTRAINT "Media_visibility_chk"    CHECK ("visibility" IN ('PRIVATE', 'PUBLIC'));
-- Evidence is never public (spec p.11 "Media", p.19 "file").
ALTER TABLE "Media"       ADD CONSTRAINT "Media_evidence_private_chk" CHECK ("purpose" <> 'EVIDENCE' OR "visibility" = 'PRIVATE');
-- Invitation emails are stored normalized so matching cannot be evaded by case.
ALTER TABLE "Invitation"  ADD CONSTRAINT "Invitation_email_lower_chk" CHECK ("email" = lower("email"));
ALTER TABLE "TwoFactor"   ADD CONSTRAINT "TwoFactor_failures_chk"  CHECK ("failedVerificationCount" >= 0);
ALTER TABLE "RateBucket"  ADD CONSTRAINT "RateBucket_count_chk"    CHECK ("count" >= 0);

-- ── Versions start at 1 on M2 tables ──
ALTER TABLE "Session"       ADD CONSTRAINT "Session_version_chk"       CHECK ("version" >= 1);
ALTER TABLE "PlatformGrant" ADD CONSTRAINT "PlatformGrant_version_chk" CHECK ("version" >= 1);
ALTER TABLE "Application"   ADD CONSTRAINT "Application_version_chk"   CHECK ("version" >= 1);
ALTER TABLE "Decision"      ADD CONSTRAINT "Decision_version_chk"      CHECK ("version" >= 1);
ALTER TABLE "Shop"          ADD CONSTRAINT "Shop_version_chk"          CHECK ("version" >= 1);
ALTER TABLE "Membership"    ADD CONSTRAINT "Membership_version_chk"    CHECK ("version" >= 1);
ALTER TABLE "ShopGrant"     ADD CONSTRAINT "ShopGrant_version_chk"     CHECK ("version" >= 1);
ALTER TABLE "Invitation"    ADD CONSTRAINT "Invitation_version_chk"    CHECK ("version" >= 1);
ALTER TABLE "Media"         ADD CONSTRAINT "Media_version_chk"         CHECK ("version" >= 1);
ALTER TABLE "Evidence"      ADD CONSTRAINT "Evidence_version_chk"      CHECK ("version" >= 1);
ALTER TABLE "Notice"        ADD CONSTRAINT "Notice_version_chk"        CHECK ("version" >= 1);
ALTER TABLE "TwoFactor"     ADD CONSTRAINT "TwoFactor_version_chk"     CHECK ("version" >= 1);

-- ── Status-dependent uniqueness ──
-- Exactly one owner membership per shop; the owner cannot be replaced through membership edits (A077).
CREATE UNIQUE INDEX "Membership_one_owner"   ON "Membership" ("shopId") WHERE "role" = 'OWNER';
-- One open invitation per shop and email (A074).
CREATE UNIQUE INDEX "Invitation_one_open"    ON "Invitation" ("shopId", "email") WHERE "accepted" IS NULL AND "withdrawn" IS NULL;
-- Retention job scans objects due for deletion (owner requirement 6).
CREATE INDEX "Media_retention_due"           ON "Media" ("deleteAfter") WHERE "deleted" IS NULL AND "deleteAfter" IS NOT NULL;

-- ── An applicant can never review their own application (A080) ──
CREATE OR REPLACE FUNCTION decision_not_self_review() RETURNS trigger AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Application" a WHERE a."id" = NEW."applicationId" AND a."userId" = NEW."reviewerId") THEN
    RAISE EXCEPTION 'applicant cannot review own application' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- INSERT only: Decision rows are append-only (below), so no update can change the reviewer.
CREATE TRIGGER "Decision_not_self_review"
  BEFORE INSERT ON "Decision"
  FOR EACH ROW EXECUTE FUNCTION decision_not_self_review();

-- Decisions are history: append-only (spec p.5 "Keep decision history").
CREATE TRIGGER "Decision_append_only" BEFORE UPDATE OR DELETE ON "Decision" FOR EACH ROW EXECUTE FUNCTION reject_mutation();
