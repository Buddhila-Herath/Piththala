-- Piththala integrity rules (spec p.5 "Tenant integrity", p.8 inventory invariants, p.19 wire format).
-- Applied as its own migration after the generated baseline. These rules must survive future changes:
-- any later migration that recreates a table must re-add them.

-- ── Tenant integrity: a variant's shop must equal its product's shop ──
-- Now declared in schema.prisma (Variant.product, map "Variant_shop_product_fkey") so Prisma keeps it.
-- See migration 20261220000200_variant_tenant_fk_managed.

-- ── Money and quantities are nonnegative / positive ──
ALTER TABLE "ShippingRule" ADD CONSTRAINT "ShippingRule_charge_chk" CHECK ("charge" >= 0 AND "days" >= 0);
ALTER TABLE "Offer"        ADD CONSTRAINT "Offer_base_chk"          CHECK ("base" >= 0);
ALTER TABLE "Offer"        ADD CONSTRAINT "Offer_mode_chk"          CHECK ("mode" IN ('FINITE', 'MADE'));
ALTER TABLE "Revision"     ADD CONSTRAINT "Revision_amounts_chk"    CHECK ("weightGrams" >= 0 AND "leadDays" >= 0 AND "number" >= 0);
ALTER TABLE "CartLine"     ADD CONSTRAINT "CartLine_quantity_chk"   CHECK ("quantity" > 0);
ALTER TABLE "Purchase"     ADD CONSTRAINT "Purchase_total_chk"      CHECK ("total" >= 0);
ALTER TABLE "Suborder"     ADD CONSTRAINT "Suborder_shipping_chk"   CHECK ("shipping" >= 0);
ALTER TABLE "OrderLine"    ADD CONSTRAINT "OrderLine_amounts_chk"
  CHECK ("quantity" > 0 AND "unitBase" >= 0 AND "unitMarkup" >= 0 AND "unitPublic" = "unitBase" + "unitMarkup"
         AND "rate" BETWEEN 0 AND 10000);
ALTER TABLE "Reservation"  ADD CONSTRAINT "Reservation_quantity_chk" CHECK ("quantity" > 0);
ALTER TABLE "Payment"      ADD CONSTRAINT "Payment_expected_chk"    CHECK ("expected" >= 0);
ALTER TABLE "PaymentEvent" ADD CONSTRAINT "PaymentEvent_amount_chk" CHECK ("amount" >= 0);
ALTER TABLE "ClaimLine"    ADD CONSTRAINT "ClaimLine_quantity_chk"  CHECK ("quantity" > 0);
ALTER TABLE "Refund"       ADD CONSTRAINT "Refund_amounts_chk"      CHECK ("amount" >= 0 AND "shipping" >= 0);
ALTER TABLE "RefundLine"   ADD CONSTRAINT "RefundLine_amounts_chk"  CHECK ("quantity" > 0 AND "base" >= 0 AND "markup" >= 0);
ALTER TABLE "Posting"      ADD CONSTRAINT "Posting_amount_chk"      CHECK ("amount" > 0 AND "side" IN ('DEBIT', 'CREDIT'));
ALTER TABLE "Payable"      ADD CONSTRAINT "Payable_amount_chk"      CHECK ("amount" >= 0);
ALTER TABLE "Settlement"   ADD CONSTRAINT "Settlement_amount_chk"   CHECK ("amount" >= 0);
ALTER TABLE "Allocation"   ADD CONSTRAINT "Allocation_amount_chk"   CHECK ("amount" >= 0);
ALTER TABLE "Media"        ADD CONSTRAINT "Media_bytes_chk"         CHECK ("bytes" >= 0);

-- ── Inventory invariant: 0 <= held <= capacity ──
ALTER TABLE "Stock" ADD CONSTRAINT "Stock_held_chk" CHECK ("held" >= 0 AND "held" <= "capacity" AND "low" >= 0);

-- ── Rates and ratings ──
ALTER TABLE "MarkupPolicy" ADD CONSTRAINT "MarkupPolicy_rate_chk" CHECK ("rate" BETWEEN 0 AND 10000);
ALTER TABLE "Review"       ADD CONSTRAINT "Review_rating_chk"     CHECK ("rating" BETWEEN 1 AND 5);

-- ── Versions start at 1 ──
ALTER TABLE "User"    ADD CONSTRAINT "User_version_chk"    CHECK ("version" >= 1);
ALTER TABLE "Product" ADD CONSTRAINT "Product_version_chk" CHECK ("version" >= 1);

-- ── Allowlisted values (spec "Permitted choices") ──
ALTER TABLE "User"          ADD CONSTRAINT "User_locale_chk"       CHECK ("locale" IN ('en', 'si', 'ta'));
ALTER TABLE "Translation"   ADD CONSTRAINT "Translation_locale_chk" CHECK ("locale" IN ('en', 'si', 'ta'));
ALTER TABLE "Media"         ADD CONSTRAINT "Media_purpose_chk"
  CHECK ("purpose" IN ('EVIDENCE', 'PRODUCT', 'REVIEW', 'CATEGORY', 'ARTICLE'));
ALTER TABLE "Media"         ADD CONSTRAINT "Media_mime_chk"
  CHECK ("mime" IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf'));
ALTER TABLE "ShopGrant"     ADD CONSTRAINT "ShopGrant_grant_chk"
  CHECK ("grant" IN ('catalog', 'inventory', 'fulfillment', 'feedback', 'finance', 'configuration'));
ALTER TABLE "PlatformGrant" ADD CONSTRAINT "PlatformGrant_grant_chk"
  CHECK ("grant" IN ('overview', 'applications', 'shops', 'catalog', 'content', 'orders', 'refunds', 'finance',
                     'settlements', 'feedback', 'users', 'privacy', 'audit', 'security', 'health', 'root'));
ALTER TABLE "Claim"         ADD CONSTRAINT "Claim_kind_chk"        CHECK ("kind" IN ('CANCEL', 'REFUND', 'RETURN'));

-- ── Status-dependent uniqueness ──
-- One active cart per signed-in owner, and per guest identifier.
CREATE UNIQUE INDEX "Cart_one_active_owner"  ON "Cart" ("ownerId")     WHERE "state" = 'ACTIVE' AND "ownerId" IS NOT NULL;
CREATE UNIQUE INDEX "Cart_one_active_guest"  ON "Cart" ("guestDigest") WHERE "state" = 'ACTIVE' AND "guestDigest" IS NOT NULL;
-- At most one open seller application per applicant.
CREATE UNIQUE INDEX "Application_one_open"   ON "Application" ("userId")
  WHERE "state" IN ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'CHANGES_REQUESTED');
-- One successful capture per order in V1.
CREATE UNIQUE INDEX "Payment_one_captured"   ON "Payment" ("orderId") WHERE "state" = 'CAPTURED';
-- Sibling category slugs are unique (slug is already globally unique; keep this if that is relaxed).
-- One primary address per user.
CREATE UNIQUE INDEX "Address_one_primary"    ON "Address" ("userId") WHERE "primary" AND "archived" IS NULL;

-- ── Category hierarchy must not contain cycles ──
CREATE OR REPLACE FUNCTION category_no_cycle() RETURNS trigger AS $$
BEGIN
  IF NEW."parentId" IS NULL THEN RETURN NEW; END IF;
  IF NEW."parentId" = NEW."id" THEN
    RAISE EXCEPTION 'category cycle' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (
    WITH RECURSIVE up AS (
      SELECT "id", "parentId" FROM "Category" WHERE "id" = NEW."parentId"
      UNION ALL
      SELECT c."id", c."parentId" FROM "Category" c JOIN up ON c."id" = up."parentId"
    )
    SELECT 1 FROM up WHERE "id" = NEW."id"
  ) THEN
    RAISE EXCEPTION 'category cycle' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "Category_no_cycle"
  BEFORE INSERT OR UPDATE OF "parentId" ON "Category"
  FOR EACH ROW EXECUTE FUNCTION category_no_cycle();

-- ── Append-only financial and audit records ──
CREATE OR REPLACE FUNCTION reject_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME USING ERRCODE = 'insufficient_privilege';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "Posting_append_only"  BEFORE UPDATE OR DELETE ON "Posting"  FOR EACH ROW EXECUTE FUNCTION reject_mutation();
CREATE TRIGGER "Audit_append_only"    BEFORE UPDATE OR DELETE ON "Audit"    FOR EACH ROW EXECUTE FUNCTION reject_mutation();
CREATE TRIGGER "Movement_append_only" BEFORE UPDATE OR DELETE ON "Movement" FOR EACH ROW EXECUTE FUNCTION reject_mutation();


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
