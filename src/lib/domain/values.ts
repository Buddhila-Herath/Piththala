/**
 * Permitted choices (spec "API DICTIONARY / VALUES"). Each list is an allowlist.
 * Plain constants only: client components import this file (through i18n config), so it must not
 * import Zod or other heavy libraries (04 F03). Zod wire schemas live in ./wire.ts.
 */

export const LOCALES = ["en", "si", "ta"] as const;
export const SORTS = ["featured", "priceAsc", "priceDesc", "newest", "rated", "reviewed"] as const;
export const STOCK_MODES = ["FINITE", "MADE"] as const;
export const PAYMENT_OUTCOMES = ["SUCCESS", "FAILURE", "PENDING", "TIMEOUT", "CANCEL"] as const;
export const SECURITY_ACTIONS = ["VERIFY_EMAIL", "CHANGE_PASSWORD", "MFA_ENROLL", "MFA_RECOVER"] as const;
export const PRIVACY_KINDS = ["EXPORT", "ERASE"] as const;
export const CLAIM_KINDS = ["CANCEL", "REFUND", "RETURN"] as const;
export const MEDIA_PURPOSES = ["EVIDENCE", "PRODUCT", "REVIEW", "CATEGORY", "ARTICLE"] as const;
export const MEDIA_MIMES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;
export const FULFILLMENT_STAGES = [
  "ACCEPTED",
  "DECLINED",
  "PREPARING",
  "READY",
  "SHIPPED",
  "DELIVERED",
  "COMPLETED",
] as const;

export const SHOP_GRANTS = ["catalog", "inventory", "fulfillment", "feedback", "finance", "configuration"] as const;
export const REPORTS = ["sales", "orders", "rating", "inventory", "products"] as const;
export const APPLICATION_DECISIONS = ["UNDER_REVIEW", "APPROVE", "CHANGES", "REJECT"] as const;
export const SHOP_ACTIONS = ["SUSPEND", "RESTORE", "PLAN"] as const;
export const MODERATION_ACTIONS = ["APPROVE", "CHANGES", "REJECT", "HIDE", "SUSPEND", "RESTORE"] as const;
export const TRUST_ACTIONS = ["HIDE", "RESTORE", "APPROVE_PHOTO", "REJECT_PHOTO", "DISMISS"] as const;
export const RESOLUTIONS = ["APPROVE", "DECLINE", "COMPLETE"] as const;
export const CONTENT_KINDS = ["article", "collection", "help"] as const;
export const PUBLISH_STATES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;
export const CONFIG_KEYS = ["RESERVATION_MINUTES", "SUPPORT_EMAIL", "LOW_STOCK_THRESHOLD"] as const;

export const PLATFORM_GRANTS = [
  "overview",
  "applications",
  "shops",
  "catalog",
  "content",
  "orders",
  "refunds",
  "finance",
  "settlements",
  "feedback",
  "users",
  "privacy",
  "audit",
  "security",
  "health",
] as const;
/** Super-admin marker grant (spec p.19 "root is reserved for Super-admin"). */
export const ROOT_GRANT = "root" as const;

export type Locale = (typeof LOCALES)[number];
export type ShopGrant = (typeof SHOP_GRANTS)[number];
export type PlatformGrant = (typeof PLATFORM_GRANTS)[number];

/** Lifecycle states (spec p.9). */
export const APPLICATION_STATES = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "CHANGES_REQUESTED",
  "APPROVED",
  "REJECTED",
  "WITHDRAWN",
] as const;
export const SHOP_STATES = ["SETUP", "ACTIVE", "SUSPENDED"] as const;
export const LISTING_STATES = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "PUBLISHED",
  "CHANGES_REQUESTED",
  "REJECTED",
  "SUSPENDED",
  "ARCHIVED",
] as const;
export const SUBORDER_STATES = [
  "AWAITING",
  "ACCEPTED",
  "PREPARING",
  "READY",
  "SHIPPED",
  "DELIVERED",
  "COMPLETED",
  "DECLINED",
  "CANCELLED",
] as const;
export const USER_STATES = ["ACTIVE", "SUSPENDED", "ARCHIVED"] as const;
export const MEMBERSHIP_ROLES = ["OWNER", "STAFF"] as const;
export const MEMBERSHIP_STATES = ["ACTIVE", "DISABLED"] as const;
/** Session assurance (ADR-014): MFA only after server-side two-factor verification. */
export const SESSION_ASSURANCES = ["PASSWORD", "MFA"] as const;
export const OUTBOX_STATES = ["READY", "LEASED", "SENT", "FAILED"] as const;
/** Media review states: PENDING is quarantine; only CLEAN or APPROVED objects may be served. */
export const MEDIA_STATES = ["PENDING", "CLEAN", "APPROVED", "REJECTED", "DELETED"] as const;
export const MEDIA_VISIBILITIES = ["PRIVATE", "PUBLIC"] as const;

/** Sri Lanka's 25 administrative districts, used for shipping rules and maker search. */
export const DISTRICTS = [
  "Ampara",
  "Anuradhapura",
  "Badulla",
  "Batticaloa",
  "Colombo",
  "Galle",
  "Gampaha",
  "Hambantota",
  "Jaffna",
  "Kalutara",
  "Kandy",
  "Kegalle",
  "Kilinochchi",
  "Kurunegala",
  "Mannar",
  "Matale",
  "Matara",
  "Monaragala",
  "Mullaitivu",
  "Nuwara Eliya",
  "Polonnaruwa",
  "Puttalam",
  "Ratnapura",
  "Trincomalee",
  "Vavuniya",
] as const;

export const TIME_ZONE = "Asia/Colombo";
