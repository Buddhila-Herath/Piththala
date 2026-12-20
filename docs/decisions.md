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

Spec routes (`/marketplace`, `/piece/[slug]`) have no locale segment, so the locale is held in a cookie and set through a Server Action. `<html lang>` follows the active locale. **The Sinhala and Tamil strings are first drafts and need review by native speakers before the pilot.**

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

`Piththala-Master-Specification.docx` carries these amendments as tracked changes (author "Claude", 2026-12-20) for the owner to accept. **`Piththala-Master-Specification.pdf` is now out of date.** No converter was available to regenerate it. Export it from Word after accepting the changes.
