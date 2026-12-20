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
