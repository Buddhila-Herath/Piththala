# Piththala

A Sri Lankan brass marketplace. One Next.js application serves buyers, independent workshops and platform operators. This is the independent V1 build described in [Piththala-Master-Specification.docx](docs/architecture/Piththala-Master-Specification.docx), with security controls from [03-security-mechanism.md](docs/guidelines/03-security-mechanism.md).

> **Pilot boundary:** fictional accounts and simulated money only. No real payments are collected.

**Status:** Milestone 1 (Foundation). See [docs/decisions.md](docs/decisions.md) for the stack and deviations, and [docs/security-controls.md](docs/security-controls.md) for control status.

## Stack

Next.js 16 (App Router, Route Handlers, Server Actions) · TypeScript · PostgreSQL on Neon · Prisma 7 · Better Auth · custom RBAC · Tailwind CSS 4 + shadcn/ui · Lucide · next-intl (English, Sinhala, Tamil) · Zod · Pino · Vitest · Playwright · GitHub Actions. Cloudflare R2, Resend and Sentry are added in the milestones that need them.

## Quick start (Windows, macOS or Linux)

You need **Node.js 24 LTS or newer** (`node --version`) and Git. No Docker is required.

### 1. Create the free Neon database (required)

1. Sign up at <https://console.neon.tech> (the free plan is enough).
2. Create a project named `piththala`. Pick the region closest to your users, for example **AWS Asia Pacific (Singapore)**.
3. On the project dashboard, click **Connect**. Copy the connection string twice:
   - with **Connection pooling ON** → this is `DATABASE_URL` (its host contains `-pooler`)
   - with **Connection pooling OFF** → this is `DIRECT_URL`

### 2. Configure the environment

In PowerShell:

```powershell
Copy-Item .env.example .env
npx @better-auth/cli secret   # paste the output into BETTER_AUTH_SECRET
```

Then open `.env` and paste your two Neon URLs. `.env` is git-ignored. Never commit it.

### 3. Install, migrate and seed

```powershell
npm install
npm run db:migrate      # applies prisma/migrations, including the integrity rules
npm run db:seed         # fictional demo data (refuses to run in production)
npm run dev             # http://localhost:3000
```

Check the server and database: <http://localhost:3000/api/v1/health>

### 4. Create the first Super-admin (once)

Sign up through the app, verify the email (in development the link is printed in the terminal), then run:

```powershell
npm run bootstrap:admin -- you@example.com
```

The command refuses to run again once a Super-admin exists.

## Scripts

| Command                         | Purpose                                      |
| ------------------------------- | -------------------------------------------- |
| `npm run dev`                   | Development server                           |
| `npm run check`                 | Lint, type check and unit tests              |
| `npm test` / `npm run test:e2e` | Vitest unit tests / Playwright browser tests |
| `npm run db:migrate`            | Create and apply migrations (development)    |
| `npm run db:deploy`             | Apply migrations (staging and production)    |
| `npm run db:seed`               | Deterministic fictional seed                 |
| `npm run db:studio`             | Browse the database                          |
| `npm run build`                 | Production build                             |

## Repository layout (spec p.14)

```
prisma/              schema.prisma, migrations, sql/rules.sql, seed.ts
src/app/             public, account, shop and admin routes; api/v1 handlers
src/modules/<name>/  policy.ts · service.ts · repository.ts   (identity, tenancy, catalog,
                     inventory, orders, fulfillment, finance, feedback, reporting)
src/integrations/    mail (Resend / console), storage (Cloudflare R2), payments (simulator)
src/jobs/            operator commands and scheduled jobs
src/lib/             db, env, money, errors, logger, authz, security, domain values
messages/            en.json · si.json · ta.json
tests/               e2e (Playwright), db (integration against PostgreSQL) and test support
scripts/             repository checks (compliance register)
docs/                decisions.md · standards-compliance.md · security-controls.md · guidelines/ · architecture/
```

## Free services, by milestone

| Service               | Needed from            | Sign-up                                                                                                              |
| --------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Neon PostgreSQL       | Milestone 1 (now)      | <https://console.neon.tech>                                                                                          |
| Resend (email)        | Milestone 2            | <https://resend.com>. Without a key, mail prints to the console in development                                       |
| Cloudflare R2 (media) | Milestone 3            | Cloudflare dashboard → R2 → create bucket `piththala-media` → API token with Object Read & Write on that bucket only |
| Sentry (errors)       | Milestone 6 or earlier | <https://sentry.io>                                                                                                  |
