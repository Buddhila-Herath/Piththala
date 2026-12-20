# Decision record

Dated decisions for the Piththala V1 build. The Master Specification (Release 1.1) is the source of truth. This file records how it was applied and where it was adapted.

## ADR-001 Stack (2026-12-20)

Modular monolith on Next.js 16 App Router + Node.js 24 LTS, TypeScript (strict), PostgreSQL on Neon Free, Prisma 7.10 with the `pg` driver adapter, Better Auth, custom RBAC, Tailwind CSS 4, shadcn/ui, Lucide, Recharts, React Hook Form, Zod 4, TanStack Query and Zustand where needed, next-intl, Sharp, Resend, Pino, Sentry, Vitest, Playwright, GitHub Actions. Cloudflare R2 for files. Docker is deferred at the owner's request.

## ADR-002 Spec companion files are not in the repository

The specification (p.17) names `schema.prisma`, `baseline.sql`, `rules.sql`, `openapi.json`, `screens.csv`, `permissions.csv` and `acceptance.csv` as authoritative companions. They were not supplied. Instead:

- `prisma/schema.prisma` is derived from Data Dictionary D01–D13.
- `prisma/sql/rules.sql` is written from spec p.5 (tenant integrity), p.8 (inventory invariants), p.19 (wire format) and the Permitted Choices tables.
- `src/lib/domain/values.ts` mirrors the Permitted Choices tables.
- The OpenAPI contract and CSV registers will be generated from the docx screen and permission registers as each milestone implements them.

**If the original companion files exist, add them to `docs/architecture/` and diff against this schema before the first production migration.**

## ADR-003 Database: PostgreSQL on Neon

As recommended on spec p.15. The app uses the pooled URL (`DATABASE_URL`). Migrations and seeds use the direct URL (`DIRECT_URL`, set in `prisma.config.ts`). Before relying on the free plan, check storage, compute hours, inactivity suspend, branch limits and point-in-time-restore retention at <https://neon.com/pricing> (spec p.13).

## ADR-004 Better Auth mapped onto the spec identity model

Better Auth owns sign-up, sign-in, verification, reset and sessions. Its tables are mapped onto the spec's models:

| Better Auth  | Spec model           | Adaptation                                                                                                  |
| ------------ | -------------------- | ----------------------------------------------------------------------------------------------------------- |
| user         | `User`               | `emailVerified Boolean` replaces spec `verified DateTime?`; adds `image`                                    |
| account      | `Identity`           | `providerId→provider`, `accountId→subject`; adds credential and OAuth token columns                         |
| session      | `Session`            | stores the random session `token` (Better Auth's model) rather than a digest; adds `ipAddress`, `userAgent` |
| verification | `Verification` (new) | email verification and reset values                                                                         |

The spec's `Token` model is kept for application tokens such as invitations, stored as digests. Passwords use Argon2id (`src/lib/security/password.ts`) in place of the library default.

## ADR-005 Money

Integer LKR minor units (`BigInt`), rates in basis points, markup rounded half up once per unit (spec p.7). Over the wire, money is a base-10 string. Unit test: `src/lib/money.test.ts` reproduces the worked checkout total of 16,200.

## ADR-006 Locale without URL prefixes

**Superseded by ADR-011 for URLs.** Spec routes (`/marketplace`, `/piece/[slug]`) originally had no locale segment, so the locale was held in a cookie and set through a Server Action. `<html lang>` follows the active locale. **The Sinhala and Tamil strings are first drafts and need review by native speakers before the pilot.**

## ADR-007 Super-admin

Represented as the platform grant `root` (spec p.19 "Root is reserved for Super-admin"). It is created only by `npm run bootstrap:admin`, which refuses to run once one exists.

## ADR-008 Where code goes (02 FS09)

The app uses a **feature-first modular monolith** inside the Next.js conventions. It has one layout. Do not add a parallel layered tree.

| Adding                         | Put it in                                                          | Rule                                                                                                     |
| ------------------------------ | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| A page or route                | `src/app/<route>/page.tsx`                                         | Thin. Calls a module service, renders state. No Prisma import (lint-enforced)                            |
| An HTTP endpoint               | `src/app/api/v1/<resource>/route.ts`                               | Wrap with `route()` from `src/lib/http.ts`; parse input with Zod; errors use the RFC 9457 contract       |
| A business rule or access rule | `src/modules/<module>/policy.ts` or a pure function in that module | No framework or database imports; unit-tested                                                            |
| A use case                     | `src/modules/<module>/service.ts`                                  | Loads the actor, authorizes, runs the transaction                                                        |
| A query                        | `src/modules/<module>/repository.ts`                               | Private to its module (lint-enforced). Takes a `Tx` client and always applies owner or tenant predicates |
| A provider client              | `src/integrations/<provider>/`                                     | Behind a small interface so tests can substitute it                                                      |
| A schema change                | `prisma/schema.prisma` + `npm run db:migrate -- --name <change>`   | Applied migrations are never edited. Raw SQL rules go in a new migration and in `prisma/sql/rules.sql`   |
| Shared UI                      | `src/components/`                                                  | Presentation only. No server infrastructure imports (lint-enforced)                                      |
| Shared server code             | `src/lib/<named-module>/`                                          | Only stable concepts with real consumers (money, errors, security)                                       |

`import/no-cycle` and `no-restricted-imports` in `eslint.config.mjs` enforce the boundaries (02 FS07).

## ADR-009 Form contract (08, for M2 onwards)

Every form has one Zod schema in its module, used by React Hook Form (`@hookform/resolvers/zod`) in the browser and parsed again in the Server Action or route handler, which decides (FORM01, FORM13). Rules the first forms (sign-up, sign-in, seller application) must meet:

- Visible labels, required markers, the right `type`/`inputMode`/`autocomplete` tokens, paste and password managers allowed (FORM02, A11Y06).
- Unicode names and Sri Lankan address formats accepted. Passwords and identifiers are never trimmed or case-folded (FORM03).
- Phone numbers stored as strings in E.164; dates parsed with an explicit `Asia/Colombo` zone (FORM04).
- Validate on blur and submit, not while typing or during IME composition (FORM06). This matters for Sinhala and Tamil input.
- Errors: `aria-invalid` + `aria-describedby` per field, and a focused error summary for long forms. Server 422 `errors[].field` maps to the same fields (FORM07, 07 ERR01).
- Keep input after failure, disable repeat submits while pending, and send an `Idempotency-Key` where duplicates matter (FORM08).

## ADR-010 Error contract and trace ID (amends spec p.10, D-models, A114)

API errors use RFC 9457 `application/problem+json` with the extensions `code`, `messageKey`, `errors[{field, code}]` and `traceId`. The correlation value has one name, `traceId`. It travels in the `x-request-id` header and is stored in the `traceId` field of logs and the `traceId` column of `Audit` and `SecurityEvent` (migration `20261220000300_trace_id_naming`). The Next.js error `digest` is a separate ID that `src/instrumentation.ts` logs next to the `traceId`.

`Piththala-Master-Specification.docx` carries these amendments as tracked changes (author "Claude", 2026-12-20) for the owner to accept. `Piththala-Master-Specification.pdf` was regenerated on 2026-12-20 with Microsoft Word from a copy of the docx with every tracked change accepted, so it shows the amended text (no `requestId` remains). If the owner rejects any tracked change, export the PDF again from the accepted docx.

## ADR-011 Locale-prefixed URLs (amends spec p.3 and P01; supersedes ADR-006 for URLs)

Each language has its own URL: `/en`, `/si`, `/ta`, then the route (`/si/marketplace`). The route files stay where they are. `src/proxy.ts` rewrites `/si/marketplace` onto `/marketplace` and hands the locale to next-intl in the `X-NEXT-INTL-LOCALE` request header. This keeps the root `not-found`, `unauthorized` and `forbidden` pages and the existing layout.

- **Unprefixed URLs** (`/`, legacy `/marketplace?category=lamps`) redirect with 307 to the saved language (`NEXT_LOCALE` cookie), then the best `Accept-Language` match, then English. Path and query are kept, and the response varies on `Cookie, Accept-Language`.
- **SEO:** each page's canonical is in its own language. Indexable pages list hreflang alternates for all three languages plus `x-default` → `/en`, and the sitemap lists each language with its alternates.
- **Safety:** a rewrite does not run the proxy again, so a prefixed API path (`/si/api/...`) is refused with a 404 problem instead of being rewritten past the origin check and rate limit.
- **Links** use `Link`, `usePathname` and `useRouter` from `@/i18n/navigation`; ESLint forbids `next/link`.
- **Switching language** saves the cookie, then fully loads the same path and query under the new prefix. A full load is needed because the shared root layout owns `<html lang>`.
- **Evidence:** `tests/e2e/locale.spec.ts`, `src/i18n/locale-path.test.ts`, `smoke.spec.ts` language switch.
- **Spec:** tracked amendments in the docx (interaction standard, P01); the PDF is regenerated.

## ADR-012 Standalone runtime and browser fixtures in CI

`npm start` and `npm run start:standalone` run `scripts/start-standalone.mjs`. It copies `.next/static` into `.next/standalone`, then runs `server.js` on `::` so `localhost` works over IPv4 and IPv6. CI's e2e job smoke-tests that server, then runs Playwright through it twice: with `E2E_FIXTURE=empty` after migrations, and with `E2E_FIXTURE=seeded` after `npm run db:seed`. Both runs cover Chromium at 390 and 1440 px and Firefox at 1440 px. `tests/e2e/catalog.spec.ts` asserts each fixture's category state exactly; without `E2E_FIXTURE` those tests skip.

## ADR-013 Identity flows on Better Auth (amends spec A010–A013; M2)

Spec P06 describes A010–A013 as a delegated provider flow with state and PKCE. Piththala's identity provider is Better Auth email and password (ADR-004). Social sign-in is deferred (owner decision D5), so 03 A08 (OIDC with PKCE) is Not Applicable until a provider is chosen.

- **Endpoints:** `/api/v1/auth/register`, `/start`, `/complete`, `/recover` and `/logout` are thin adapters over Better Auth server APIs. Better Auth's own `/api/auth/*` endpoints stay behind its origin checks. Contract kept from the spec:
  - Identical responses for existing and new emails
  - Internal return paths only (`safeReturnPath`)
  - A fresh session on sign-in
- **Email verification is required in every environment.** Better Auth returns its generic duplicate-email response only when verification is required. Before this change it was production-only, so development and test builds disclosed existing accounts.
  - `onExistingUserSignUp` sends an "you already have an account" message instead of returning an error.
  - Tests read the mail capture sink.
  - Evidence: `tests/unit/auth-library-contract.test.ts` "with email verification required, a duplicate sign-up looks like a new one" and the counter-example without it.
- **Password reset** keeps Better Auth's identical response for unknown emails (same contract test). Mail goes through the outbox (ADR-018), a short DB write, so delivery time does not reveal whether an account exists.
- **Passwords** found in the bundled common and breached list are rejected at registration, reset and change (owner decision D4; provenance in `data/passwords/PROVENANCE.md`).
- **Amendment 2026-12-21 (Phase 3, pending owner review): Better Auth's `/api/auth/*` HTTP endpoints are closed.**
  - The catch-all route answers 404 for every path. Every flow goes through `/api/v1/auth/*`, `/api/v1/me*` and Server Actions, which call `auth.api` on the server.
  - Reasons:
    - The library route would expose a state-changing GET (`/verify-email`, against 03 A05).
    - It would expose endpoints the product does not use.
    - It would give a second path to sign-up and sign-in that skips the app's CSRF, throttling, audit and error wording.
  - The before hooks in `src/lib/auth.ts` still apply to every `auth.api` call, as a second layer.
  - Evidence: `tests/e2e/identity.spec.ts` "ADR-013: Better Auth's own HTTP endpoints are closed".
  - Phase 4 two-factor flows follow the same pattern: Server Actions and `/api/v1/auth/complete`.

## ADR-014 Session lifetime, assurance and step-up (owner decision D8)

Better Auth extends `expiresAt` whenever a session is used past `updateAge` (sliding expiry), and it has no absolute cap. Piththala adds one.

| Session                                               | Idle (sliding `expiresIn`) | Absolute (from `Session.createdAt`) |
| ----------------------------------------------------- | -------------------------- | ----------------------------------- |
| Ordinary account                                      | 7 days                     | 30 days                             |
| Account holding any platform grant                    | 30 minutes                 | 12 hours                            |
| Step-up freshness for sensitive actions (`assuredAt`) | —                          | 10 minutes                          |

- `currentActor()` enforces the absolute cap and the platform idle limit, and deletes a session that exceeds them. `session.cookieCache` stays disabled, so a deleted session fails on its next request (T04).
- `Session.assurance` (`PASSWORD` | `MFA`) and new `Session.assuredAt` are written **only** by a server-side `hooks.after` on successful `/two-factor/verify-totp` and `/two-factor/verify-backup-code`. No client input reaches them.
  - The contract test shows the hook sees the new session at sign-in and the current session at step-up.
  - `currentActor()` derives `mfa` from `assurance = MFA` on the current session.
- **Rotation:**
  - Password sign-in and two-factor completion create a new session. The contract test confirms a fresh row after verification and that the challenge cookie cannot be replayed.
  - Platform grant changes, account suspension, password change and MFA reset delete all of the target's sessions.
  - Shop grant changes take effect on the next request, because the actor is rebuilt from the database every time.
- **Step-up:** a sensitive write requires `assurance = MFA` and `assuredAt` within 10 minutes. Otherwise it returns 403 `errors.stepUpRequired`, and the UI asks for a fresh code.
  - Applies to grant changes, suspension, MFA disable, backup-code regeneration and assisted MFA reset.

## ADR-015 Multi-factor authentication and recovery (owner decision D6; requirements 2 and 3)

- **Method:** TOTP plus single-use backup codes through Better Auth's `twoFactor` plugin. The plugin encrypts secrets with the auth secret.
  - Email OTP is not configured: an inbox is not a second factor.
  - "Trust this device" is never honoured. A before-hook forces `trustDevice` to false, so every privileged sign-in needs the second factor.
- **Who must use it:** every account holding a platform grant (`User.mfaRequired`, set when any platform grant is assigned). Such an account without an enrolled factor is sent to enrolment and denied every platform action. Ordinary buyers, applicants and shop users may enrol optionally.
- **Brute force:**
  - At sign-in, the plugin allows 5 attempts per challenge and locks the account after 10 failures for 15 minutes.
  - At step-up on an existing session, the plugin counts **no** failures (contract test "failed step-up codes on an existing session are not counted"). Piththala adds its own limiter: 5 failed step-up attempts per user per 15 minutes, then 429.
  - A code already accepted for that user in its 30-second window is refused, so a replayed code cannot satisfy step-up.
- **Recovery paths.** Email or a password reset alone never removes MFA (P16).
  1. **Backup code:** signs in once and is consumed. The user is sent to re-enrol, and all other sessions are revoked.
  2. **Assisted reset** by another platform account. Allowed only when **all** of these hold:
     - The actor holds `users`, with `assurance = MFA` and fresh step-up.
     - The actor is not the target (no self-approval).
     - The actor dominates the target: the target's platform grants are a strict subset of the actor's. Only a Super-admin (`root`) may reset an account holding `users` or `root`.
     - Shop owners and shop staff can never reset any account (requirement 3).
     - A reason is recorded.

     The target's factor and sessions are removed and enrolment is forced. Granted and denied attempts are both audited.

  3. **Last Super-admin:** `npm run recover:mfa -- <email>` is a protected operator command modelled on `bootstrap:admin`. It requires operator database access and refuses while another active Super-admin with MFA exists, who must use path 2 instead. It runs in one serializable transaction and writes an audit row.
- Disabling MFA, regenerating backup codes and assisted resets all require step-up (ADR-014).

## ADR-016 Write protection: CSRF token and idempotency key (spec p.19; 03 A05, B05; 06 API08)

- **CSRF:** every unsafe `/api/v1` request needs `X-CSRF-Token`.
  - The token is `HMAC-SHA256(secret, sessionId + ":" + purpose)` and is compared in constant time.
  - It is delivered in a non-HttpOnly, SameSite=Strict cookie that only same-origin script can read.
  - Server Actions keep Next.js origin protection and also carry the token in a hidden field.
  - The existing same-origin check in `proxy.ts` stays as the outer layer. Better Auth's own `/api/auth/*` endpoints keep the library's origin checks.
- **Idempotency:** writes whose repetition matters need `Idempotency-Key`.
  - Keys are stored in the existing `Idempotency` model under the unique (subject, operation, key) with a SHA-256 digest of the normalized input and the response.
  - An identical retry returns the stored response after authority is rechecked.
  - The same key with different input returns 409.
  - Keys expire after 24 hours and are never logged.

## ADR-017 Active shop scope (spec p.2; 03 A09)

- A person may hold memberships in several shops. The selected workspace is the `piththala_shop` cookie (a shop ID).
  - It is **untrusted**. Every request validates it against `actor.shops`, which is built from database records.
  - A missing or invalid value falls back to the only membership, or to a chooser.
  - Choosing a workspace never creates or widens a grant.
- Shop services take `shopId` explicitly and call `authorize({ scope: "shop", shopId, grant })`. Tenancy repositories put `shopId` in every query predicate.
- A record outside the caller's scope returns **404**, not 403, so its existence is not disclosed (spec p.10).

## ADR-018 Transactional outbox for mail and notices (spec p.9, p.12; 01 CODE12–CODE14; 07 ERR04, ERR05)

- **Same transaction:** authentication mail, invitations, application decisions and security notices are written to `Outbox` in the transaction that causes them. A mail failure can never undo the business change.
- **Delivery:**
  - After the response, the server drains the queue with Next.js `after()`.
  - `npm run jobs:outbox` is the scheduled retry path. It claims due rows with `FOR UPDATE SKIP LOCKED` under a 60-second lease.
  - Retries use exponential backoff with jitter, up to 8 attempts, after which the row is `FAILED` for operator review.
  - One message per `eventKey`.
  - Payloads with links (verification, reset, invitation) are scrubbed once the message is sent.
- **Message selection** (template and locale, `src/integrations/mail/templates.ts`) is separate from transport (`Mailer`).
- **Transports** (`MAIL_TRANSPORT`):

  | Transport | Behaviour                                                                                                |
  | --------- | -------------------------------------------------------------------------------------------------------- |
  | `console` | Development default                                                                                      |
  | `capture` | Writes each message as a JSON file to `MAIL_CAPTURE_DIR`, for local and CI browser tests. Never delivers |
  | `resend`  | Real delivery. Hosted configuration waits for the owner's confirmation (decision D10)                    |

  A production deployment must use `resend`.

- **Test deployments:** CI's browser tests run a production build. `DEPLOYMENT_ENV=test` marks such a run, and is accepted only when `APP_URL` is a loopback address, so a real deployment cannot claim to be a test. When `DEPLOYMENT_ENV` is unset, a `NODE_ENV=production` build is treated as production.

## ADR-019 Shared rate limiting (spec p.11 "Abuse prevention"; 03 A03, B04, P14)

- **Two layers.**
  - The coarse per-client `/api` limiter in `proxy.ts` stays in-process. It runs on every request and must not need a database round trip. It is documented as per-instance.
  - Identity-sensitive operations use a new PostgreSQL-backed limiter (`RateBucket`, an atomic upsert per key) that every instance shares: sign-in per account, registration, recovery, step-up, invitations.
  - Better Auth uses database rate-limit storage (`RateLimit`) with stricter custom rules for `/sign-in/email`, `/sign-up/email`, `/request-password-reset` and `/two-factor/*`.
- **Per-account sign-in throttling** counts failed sign-ins by `HMAC(secret, normalized email)`. Raw emails are never stored in throttle or security-event keys.
  - Delays grow with failures, and there is no permanent lockout.
  - A service-wide failed-sign-in counter flags password spraying across many accounts.

## ADR-020 Privileged-access switch (owner requirement 9; spec p.13, X27)

- `PLATFORM_CONSOLE_ENABLED` defaults to `false`. While it is false, every `platform` and `root` requirement is denied, whatever grants or MFA the caller has.
- It is set to `true` only in local and test environments that exercise the M2 privileged journeys. **It is not enabled for production, or any publicly reachable environment, without explicit owner approval.**
- Production start-up still refuses `DEMO_ACCESS`. M2 adds refusal of seed commands and of fixture accounts on `.invalid` domains that hold grants (X27).

## ADR-021 Branch protection and the temporary reviewer exception (2026-12-20, M2 Phase 0)

The owner approved decision D2 of `docs/plans/M2-implementation-plan.md`. `main` is protected through the GitHub API:

- **Required checks:** `verify`, `database`, `e2e` and `secrets-scan` (CI), and `analyze` (CodeQL). All five passed on the first hosted run of the M1 stabilization commits (`1be6e6f`: CI run 50659663430, CodeQL run 50659663540). `dependency-review` is not required because it runs only on pull requests.
- **Force pushes and branch deletion:** blocked.
- **Required pull-request review: not enabled.** This is a temporary exception. The project has one maintainer, and the owner commits phase work directly on `main`. `enforce_admins` is off, so the owner's direct pushes go through, and CI still runs on every push. The next phase does not start until that run is green.
- **Compensating controls:**
  - Each phase lands as separate, focused commits.
  - Every phase ends with the full local regression run (`npm run check`, coverage, DB tests and drift, build, browser suites) and a green hosted run.
  - Tests and security controls are never weakened to obtain a pass.
- **Exit from the exception:** when a second reviewer joins, enable required reviews (at least 1, code-owner review for `src/lib/auth.ts`, `src/lib/authz/**`, `prisma/**` and `.github/**`) and turn on `enforce_admins`.

Register rows 03/O01 and 01/CODE11 reference this record.
