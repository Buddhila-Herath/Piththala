# Piththala

A Sri Lankan brass marketplace. One Next.js application serves buyers, independent workshops and platform operators, in English, Sinhala and Tamil.

> **Pilot boundary:** fictional accounts and simulated money only. No real payments are collected.

**Status:** Milestone 1 (Foundation) complete. Compliance with the engineering guidelines is tracked in [docs/standards-compliance.md](docs/standards-compliance.md).

## Stack

| Area            | Choice                                                    |
| --------------- | --------------------------------------------------------- |
| Framework       | Next.js 16 (App Router, Route Handlers, Server Actions)   |
| Language        | TypeScript (strict)                                       |
| Database        | PostgreSQL on Neon, Prisma 7                              |
| Auth and roles  | Better Auth, custom RBAC policy                           |
| UI              | Tailwind CSS 4, shadcn/ui, Lucide                         |
| i18n            | next-intl (en, si, ta)                                    |
| Validation      | Zod                                                       |
| Errors and logs | RFC 9457 problem+json with `traceId`, Pino with redaction |
| Tests           | Vitest, Playwright, axe-core                              |
| CI              | GitHub Actions                                            |

Cloudflare R2, Resend and Sentry are added in the milestones that need them (see [Services by milestone](#services-by-milestone)).

## Quick start

You need **Node.js 24 LTS or newer** and Git. Docker is not required.

**1. Create a Neon database.** Sign up at <https://console.neon.tech> (the free plan is enough) and create a project named `piththala` in the region nearest your users. Under **Connect**, copy two connection strings:

- pooling **on** → `DATABASE_URL` (the host contains `-pooler`)
- pooling **off** → `DIRECT_URL`

**2. Configure the environment.**

```powershell
Copy-Item .env.example .env
npx @better-auth/cli secret   # paste into BETTER_AUTH_SECRET
```

Paste both Neon URLs into `.env`. The file is git-ignored; never commit it.

**3. Install, migrate, seed and run.**

```powershell
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

Open <http://localhost:3000>. The health check is at <http://localhost:3000/api/v1/health>.

**4. Create the first Super-admin (once).** Sign up in the app and verify your email. In development the verification link is printed in the terminal. Then run:

```powershell
npm run bootstrap:admin -- you@example.com
```

The command refuses to run again once a Super-admin exists.

## Scripts

| Command                    | Purpose                                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------- |
| `npm run dev`              | Development server                                                                                |
| `npm run build`            | Production build (standalone output)                                                              |
| `npm start`                | Run the standalone production build (copies static assets, starts `server.js`)                    |
| `npm run check`            | Format check, lint, type check and unit tests: run before each commit                             |
| `npm test`                 | Unit tests                                                                                        |
| `npm run test:coverage`    | Unit tests with coverage thresholds                                                               |
| `npm run test:db`          | Database integrity tests (local PostgreSQL only)                                                  |
| `npm run test:e2e`         | Playwright tests in Chromium and Firefox; set `E2E_FIXTURE=empty` or `seeded` for the data checks |
| `npm run db:migrate`       | Create and apply migrations (development)                                                         |
| `npm run db:deploy`        | Apply migrations (staging and production)                                                         |
| `npm run db:drift`         | Fail if the database differs from the Prisma schema                                               |
| `npm run db:seed`          | Deterministic fictional seed (refuses to run in production)                                       |
| `npm run db:studio`        | Browse the database                                                                               |
| `npm run compliance:check` | Confirm the compliance register covers every guideline item                                       |

CI runs every check above on Node 24. Migrations, drift and database tests run against an ephemeral PostgreSQL 18 database. The browser suite runs twice against the standalone server, once on an empty database and once after the seed.

Pages live under a language prefix: `/en`, `/si` or `/ta`. An unprefixed URL redirects to the saved language, then the browser language, then English (ADR-011).

## Repository layout

```
prisma/              schema, migrations, sql/rules.sql, seed
src/app/             pages, route handlers (api/v1), error and access pages
src/modules/<name>/  policy · service · repository per domain module
src/integrations/    mail, storage, payments (simulator)
src/jobs/            operator commands and scheduled jobs
src/lib/             db, env, errors, logger, authz, security, seo, domain values
src/components/      shared UI
messages/            en.json · si.json · ta.json
tests/               unit, db (integration) and e2e
scripts/             compliance and performance tooling
docs/                see below
```

## Documentation

| Document                                                                      | Contents                                          |
| ----------------------------------------------------------------------------- | ------------------------------------------------- |
| [Master Specification](docs/architecture/Piththala-Master-Specification.docx) | Product and architecture specification            |
| [Guidelines](docs/guidelines/README.md)                                       | The 11 engineering standards                      |
| [Standards compliance](docs/standards-compliance.md)                          | Status and evidence for every guideline item      |
| [Security controls](docs/security-controls.md)                                | Security control status and tests                 |
| [Threat model](docs/threat-model.md)                                          | Assets, threats and mitigations                   |
| [Database](docs/database.md)                                                  | Entities, indexes, migrations, backup and restore |
| [API contract](docs/contracts/openapi.json)                                   | OpenAPI 3.1 and the problem+json error schema     |
| [Performance baseline](docs/performance-baseline.md)                          | Measured latency, bundle size and Web Vitals      |
| [Decisions](docs/decisions.md)                                                | Architecture decision records                     |

## Services by milestone

| Service               | Needed from            | Setup                                                                                         |
| --------------------- | ---------------------- | --------------------------------------------------------------------------------------------- |
| Neon PostgreSQL       | Milestone 1            | <https://console.neon.tech>                                                                   |
| Resend (email)        | Milestone 2            | <https://resend.com>. Without a key, mail prints to the console in development                |
| Cloudflare R2 (media) | Milestone 3            | Create bucket `piththala-media` and an API token with Object Read & Write on that bucket only |
| Sentry (errors)       | Milestone 6 or earlier | <https://sentry.io>                                                                           |
