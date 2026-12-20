# Threat model

Covers guide 03 D01, D02, D04, SD01 and SD02 for Milestone 1, and Milestone 2 (identity, MFA, seller onboarding, tenancy and platform administration; section "M2 additions" below). Review it whenever a trust boundary changes: new provider, new role, uploads (M3), payments (M4). Owner: engineering lead. The outside review of D01, D02, D04, SD01 and SD02 is still pending (M1 sign-off item) and now covers both milestones. Next review: end of M2.

## Data flow (D01, SD01)

```mermaid
flowchart LR
  subgraph Internet["Untrusted: internet"]
    B[Browser: buyer, seller, staff]
    BOT[Crawler / attacker]
  end
  subgraph App["Trust boundary: Next.js server (one deployable)"]
    PX["proxy.ts<br/>trace ID, CSP nonce,<br/>origin check, rate limit"]
    PG["Pages and Server Actions<br/>guardPage(): 401/403"]
    API["Route handlers /api/v1<br/>route(): RFC 9457 errors"]
    AUTH["Better Auth /api/auth<br/>sessions, Argon2id"]
    SVC["Module services<br/>currentActor() → authorize()"]
    REPO["Repositories<br/>owner / tenant predicates"]
  end
  subgraph Data["Trust boundary: managed data stores"]
    DB[("Neon PostgreSQL<br/>TLS verify-full")]
    R2[("Cloudflare R2<br/>private bucket (M3)")]
  end
  subgraph Providers["Third parties"]
    MAIL[Resend email (M2)]
    SENTRY[Sentry (optional)]
  end
  subgraph Build["Trust boundary: delivery"]
    GH[GitHub Actions<br/>pinned actions, no prod secrets]
  end
  B -- HTTPS, cookies --> PX
  BOT -- HTTPS --> PX
  PX --> PG & API & AUTH
  PG & API --> SVC --> REPO --> DB
  AUTH --> DB
  SVC -. signed URLs .-> R2
  SVC -. outbox .-> MAIL
  App -. redacted errors .-> SENTRY
  GH -- build artifact --> App
```

Identity is established at **AUTH** (session cookie) and turned into an `Actor` by `currentActor()` in `src/modules/identity/service.ts` from database records only. Ownership and tenant scope change at **SVC** (`authorize()`) and are enforced again in **REPO** query predicates and in database composite foreign keys (`prisma/sql/rules.sql`).

**Traced sensitive operation:** a signed-in shop member opens `/shop/overview`.

1. `proxy.ts` assigns a server-generated trace ID (`x-request-id`) and sets the CSP.
2. The page calls `currentActor()`. Better Auth validates the session cookie and the repository loads current memberships.
3. `guardPage({ scope: "member" })` returns 401 for guests and 403 for non-members. Next.js marks both responses `noindex`.
4. M2: each shop action calls `authorize()` with `shopId`, and the repository filters by `shopId`.

## Sensitive data inventory (D02)

| Data                                 | Where it lives                   | Copies                              | Who can read                                                   | Expiry / deletion                                                         |
| ------------------------------------ | -------------------------------- | ----------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Email, name                          | `User`                           | Session lookups, mail provider (M2) | The user; platform `users` grant                               | Account deletion via privacy request (M5)                                 |
| Password hash (Argon2id)             | `Identity.password`              | None                                | Nobody (verify only)                                           | Deleted with the identity                                                 |
| Session token                        | `Session.token`, HttpOnly cookie | None                                | Better Auth only                                               | 7-day absolute, revoked on password reset                                 |
| Verification and reset values        | `Verification`                   | Email link                          | Recipient                                                      | 30 minutes (reset)                                                        |
| Postal address, phone                | `Address`, order snapshots (M4)  | Fulfillment views                   | Owner; shop staff with `fulfillment` grant for their suborders | Retained for order records (policy in M5)                                 |
| Seller application contact and story | `Application`                    | Admin review                        | Applicant; platform `applications` grant                       | Per retention policy (M5)                                                 |
| Evidence media                       | R2 private bucket (M3)           | Signed URLs (60 s)                  | Owner; platform staff with grant                               | Retention job (M5)                                                        |
| Payment references                   | `Payment` (simulated)            | None                                | Order owner; finance grants                                    | Never real card data (spec: simulation only)                              |
| Logs                                 | stdout (Pino)                    | Host log store                      | Operators                                                      | Addresses, phones, tokens, cookies, emails redacted (`src/lib/logger.ts`) |
| Backups                              | Neon PITR                        | Neon                                | Neon project admins                                            | Neon retention window (see `docs/database.md`)                            |

The app collects no analytics in M1.

## Abuse cases (D04)

| Abuse case                                 | Preventive control                                                                | Test                                                                             |
| ------------------------------------------ | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Account takeover by password guessing      | Better Auth rate limit (30/min), Argon2id, 10–128-character passwords             | `hardening.test.ts` (Argon2id). Per-account throttle and lockout tests in M2     |
| Cross-shop data access (IDOR/BOLA)         | `authorize()` with shop scope; repository predicates; composite tenant FKs        | `policy.test.ts` T02; `tests/db/integrity.test.ts` cross-tenant FK               |
| Reaching private pages directly            | `guardPage()` on every private page                                               | `tests/e2e/security.spec.ts` T01                                                 |
| CSRF on cookie-authenticated writes        | Same-origin check in `proxy.ts`; SameSite=Lax cookies; Server Action origin check | `security.test.ts`, `smoke.spec.ts`, `security.spec.ts`                          |
| Bypassing the proxy with prefetch headers  | API matcher has no header exclusions                                              | `security.spec.ts` "prefetch headers cannot skip the API origin check"           |
| Reaching the API through a locale prefix   | Proxy refuses `/<locale>/api/*` with 404 before any rewrite                       | `locale.spec.ts` "a locale prefix never reaches the API around the proxy checks" |
| Evading rate limits with forged IP headers | Forwarding headers trusted only with `TRUST_PROXY=true`                           | `hardening.test.ts` client key                                                   |
| Bulk scraping of the API                   | Per-client read limit (300/min) and bounded memory                                | `security.test.ts` rate limiting                                                 |
| Duplicate purchase on retry                | `Idempotency` table and unique keys (M4)                                          | Planned M4 (03 B05, 06 API14)                                                    |

## STRIDE review (SD02)

| Component         | Threat                                    | Likelihood / impact | Mitigation                                                                   | Owner | Remaining risk                                                      | Test                                    |
| ----------------- | ----------------------------------------- | ------------------- | ---------------------------------------------------------------------------- | ----- | ------------------------------------------------------------------- | --------------------------------------- |
| Session cookie    | **S**poofing: stolen or fixed session     | Medium / High       | HttpOnly, Secure, SameSite=Lax; rotation by Better Auth; revoke on reset     | Eng   | No MFA until M2                                                     | M2: T04                                 |
| Prices and totals | **T**ampering: client sends a price       | Medium / High       | Server-side pricing in `money.ts`; DB CHECKs                                 | Eng   | Checkout not built                                                  | `money.test.ts`; M4: T06                |
| Admin actions     | **R**epudiation                           | Low / Medium        | `Audit` and `SecurityEvent` tables; trace ID on every response               | Eng   | Writers arrive in M2                                                | M2                                      |
| Shop data         | **I**nformation disclosure across tenants | Medium / High       | Actor from DB records, `authorize()`, repository predicates, composite FKs   | Eng   | Repositories per module still to write                              | `policy.test.ts`, `tests/db`            |
| API               | **D**enial of service                     | Medium / Medium     | Rate limits, 1 MB action body cap, bounded limiter memory                    | Eng   | In-process limiter is per instance; shared store before scaling out | `security.test.ts`                      |
| Grants            | **E**levation of privilege                | Low / High          | One-time `bootstrap:admin`; unknown grants dropped; platform scope needs MFA | Eng   | Grant management UI in M2                                           | `build-actor.test.ts`, `policy.test.ts` |

## M2 additions (identity, MFA, onboarding, tenancy, administration)

Design records: ADR-013 to ADR-020 in `docs/decisions.md`. Library behaviour that these controls rely on is pinned by `tests/unit/auth-library-contract.test.ts`.

### New flows and trust boundaries (D01, SD01)

```mermaid
flowchart LR
  B[Browser] -- "password, TOTP, CSRF token" --> AUTH["Better Auth /api/auth<br/>sign-in, 2FA challenge"]
  AUTH -- "after-hook: assurance=MFA, assuredAt" --> SES[("Session")]
  B -- "X-CSRF-Token, Idempotency-Key" --> API["/api/v1 + Server Actions"]
  API --> SVC["identity / tenancy services<br/>authorize(), step-up check"]
  SVC -- "same transaction" --> OUT[("Outbox")] & AUD[("Audit, SecurityEvent")]
  JOB["jobs:outbox (lease, retry)"] --> OUT
  JOB --> MAIL["Mailer: console sink (dev) / Resend (pending owner)"]
  SVC -- "server-generated key, quarantine" --> EVD[("Evidence storage<br/>local disk (dev/CI) / R2 private (pending)")]
  SVC -- "short-lived link after fresh check" --> B
  OP["Operator CLI<br/>bootstrap:admin, recover:mfa"] -- "direct DB, audited" --> SES & AUD
```

New trust changes:

- A password session has `assurance = PASSWORD` until a second factor is verified server-side.
- An invitation token proves only possession of a link. Acceptance also requires a signed-in account whose verified email matches.
- Evidence files cross from the applicant into private storage and leave only through a fresh permission check.
- Operator commands bypass the web tier, so each refuses unless its preconditions hold and writes an audit row.

**Traced sensitive operation (M2): a reviewer approves a seller application.**

1. The reviewer signs in with password and TOTP. The hook marks the new session MFA.
2. `/admin/applications/{id}` needs `PLATFORM_CONSOLE_ENABLED`, the `applications` grant and MFA assurance.
3. The decision write needs the CSRF token, an idempotency key, the expected application version and a reason. The service rejects a reviewer who is the applicant, and so does a database trigger.
4. One serializable transaction creates the shop (SETUP), the owner membership, the decision, an audit row with redacted before and after values and the outbox notice. A repeated approval returns 409, and exactly one shop exists.

### Sensitive data added (D02)

| Data                                             | Where it lives                              | Who can read                                    | Expiry / deletion                                                                                                        |
| ------------------------------------------------ | ------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| TOTP secret, backup codes                        | `TwoFactor` (encrypted by Better Auth)      | Nobody (verify only)                            | Deleted on MFA disable or assisted reset                                                                                 |
| Invitation token                                 | SHA-256 digest in `Invitation`; email link  | Recipient                                       | Expiry; single use; cancelled invitations cannot be redeemed                                                             |
| Seller evidence (identity or business documents) | Private storage + `Media`/`Evidence`        | Applicant; reviewer assigned to the application | Configurable retention, values pending owner confirmation (`docs/evidence-handling.md`); quarantine purge after 24 hours |
| Security events                                  | `SecurityEvent` (email as HMAC digest only) | Platform `security` grant (viewer in M5)        | Retention policy in M5                                                                                                   |
| Audit before/after                               | `Audit` (append-only)                       | Platform `audit` grant (viewer in M5)           | Redacted at write time; retention policy in M5                                                                           |

### Abuse cases (D04)

| Abuse case                                          | Preventive control                                                                                                                                    | Test                                                          |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Account enumeration at registration                 | Verification required everywhere; identical duplicate response; existing holder notified by mail (ADR-013)                                            | `auth-library-contract.test.ts`; registration e2e (Phase 3)   |
| Credential stuffing and password spraying           | Per-account HMAC-keyed throttle, per-source and service-wide limits in PostgreSQL (ADR-019); breached-password list                                   | Limiter DB tests; sign-in e2e (Phase 3)                       |
| Brute-forcing TOTP at step-up with a stolen session | Piththala step-up limiter (the plugin does not count these attempts) and code-reuse refusal (ADR-015)                                                 | Contract test proves the gap; step-up limiter tests (Phase 4) |
| Skipping MFA with "trust this device"               | `trustDevice` forced off by a before-hook                                                                                                             | Phase 4 test                                                  |
| MFA-reset social engineering or self-approval       | Assisted reset needs another platform account with `users`, fresh MFA, strict grant dominance and a reason; never self; email reset never removes MFA | Phase 4 recovery tests, X14                                   |
| Lower-privileged staff taking over a higher account | Dominance rule; shop roles cannot touch accounts; only root assigns platform grants; no self-escalation                                               | Phase 4 and 7 tests, X15                                      |
| Self-approval of a seller application               | Service check plus database trigger on `Decision`                                                                                                     | Phase 5 DB and service tests                                  |
| Double approval creating two shops                  | Serializable transaction, unique `Shop.applicationId`, idempotency key                                                                                | Concurrent approval test (Phase 5)                            |
| Invitation token theft or reuse                     | Digest-only storage, expiry, single use by conditional update, verified-email match                                                                   | Invitation race and expiry tests (Phase 6)                    |
| Tenant switching by editing the shop cookie or IDs  | Cookie validated against DB memberships; repository `shopId` predicates; 404 outside scope; composite FKs                                             | X10 across three shops (Phase 6, 8)                           |
| Evidence leakage or malicious upload                | Server-generated keys, signature and MIME checks, quarantine, owner or assigned reviewer only, short-lived links, retention purge                     | X16 (Phase 5)                                                 |
| Opening privileged consoles by accident             | `PLATFORM_CONSOLE_ENABLED` off by default (ADR-020) plus grants plus MFA                                                                              | Phase 4 and 7 denial tests, X27                               |

### STRIDE additions (SD02)

| Component            | Threat                                              | Likelihood / impact | Mitigation                                                                    | Remaining risk                                  | Test          |
| -------------------- | --------------------------------------------------- | ------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------- | ------------- |
| Two-factor challenge | **S**poofing: replay of a challenge cookie          | Low / High          | Challenge value consumed on use; fresh session on success                     | None known                                      | Contract test |
| Decision records     | **T**ampering: stale or forged decision             | Medium / High       | Expected version, CSRF token, idempotency key, server-derived reviewer        | —                                               | Phase 5       |
| Grant changes        | **R**epudiation                                     | Low / High          | Audit with actor, reason, redacted before/after and trace ID; denials audited | Audit viewer arrives in M5                      | Phase 7       |
| Evidence             | **I**nformation disclosure                          | Medium / High       | Private storage, fresh permission per link, short expiry                      | Local disk adapter only until R2 is provisioned | Phase 5       |
| Sign-in              | **D**enial of service through lockout of a victim   | Medium / Medium     | Increasing delays, no permanent lockout, per-source limits                    | Shared NAT users share the source limit         | Phase 3       |
| Platform grants      | **E**levation through MFA reset or grant assignment | Low / High          | Dominance rule, root-only assignment, step-up, last-root protection           | Single operator holds CLI recovery              | Phase 4, 7    |
