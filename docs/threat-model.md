# Threat model

Covers guide 03 D01, D02, D04, SD01 and SD02 for Milestone 1. Review it whenever a trust boundary changes: new provider, new role, uploads (M3), payments (M4). Owner: engineering lead. Next review: start of M2.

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
