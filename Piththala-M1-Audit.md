# Piththala | Milestone 1 engineering audit

20 December 2026 · Windows x64 · Desktop repository HEAD 99c7e6d · Local production build

**Decision: Conditional go for M2 foundation work. Hold formal M1 sign-off and public deployment.** The tested application serves a working localized homepage, routing, database and access-control foundation. No complete buyer, seller or platform administrator journey was demonstrated. Complete the high-priority work below before opening privileged access or depending on the release pipeline.

## Scope and scoring

I copied the working files and installed dependencies into an isolated audit directory, excluding the real .env, Git metadata, previous builds and test output. The original tree initially showed a deleted AGENTS.md. During the audit HEAD advanced to b88476b, which committed only that deletion. The final status was clean. The 98 non-generated src files matched the audit copy by hash at comparison. I inventoried the codebase, inspected key implementations, tests, workflows, milestone text and policies, and exercised the existing suites. This was a targeted source review plus execution of the project checks. It does not certify every line, production configuration or future feature.

**M1 score: 79/100.** Ten equally weighted judgments, each out of ten. A 10 requires representative passing evidence including the intended runtime. A 7–8 indicates a working foundation with gaps. This is an engineering assessment, separate from checklist completion.

| Area | /10 | Evidence and limitation |
| --- | ---: | --- |
| Architecture and scope | 8 | Module boundaries present. Seven service files are scaffolds. |
| Code quality | 9 | Formatting, lint, strict type checks and build pass. Reproduce with the pinned runtime. |
| PostgreSQL and Prisma | 9 | Four migrations, eight integrity tests, repeat seed and drift detection pass. Hosted recovery untested. |
| API and error handling | 8 | Health and proxy error contracts pass. Full business API coverage awaits future endpoints. |
| Authentication and authorization | 7 | Guest access denied and policy tests pass. Signed-in role journeys and MFA remain open. |
| Responsive UI and accessibility | 9 | Three locales, five widths, keyboard and automated accessibility checks. Manual assistive technology review outstanding. |
| Localization and SEO | 7 | Locale rendering and metadata tests pass. Separate language URLs unimplemented. |
| Local performance | 8 | Fast local response and stable rendered layout. No remote capacity or field evidence. |
| Test quality | 8 | Repeatable local suites. Seeded data assertions and startup defect investigation remain. |
| CI, release and recovery | 6 | Standalone build works locally. Hosted CI, required reviews, restore drill and environment parity remain unconfirmed. |

## Reproduced results

| Check | Observed outcome |
| --- | --- |
| npm run compliance:check | 325 rows match guide checkbox IDs and allowed statuses. Evidence truth needs separate review. |
| npm run check | Passed formatting, lint, type generation, type checking and 68 tests in 10 files. |
| npm test repeated | Five additional launches, 68/68 each. QA09 was not reproduced. These were not file-change stress tests. |
| npm run test:coverage | 68 passed. Statements 84.41%, branches 76.37%, functions 81.94%, lines 89.29%. Scope is the configured subset, not the entire application. |
| PostgreSQL 18 | Isolated loopback database. Migrations applied. npm run test:db passed 8/8. Seed ran twice successfully without demo credentials. |
| npm run db:drift | Clean schema returned 0. Adding a temporary table in the disposable database returned 2. Removing it restored 0. |
| npm run build | Passed on Node 26.15.0, Next 16.5.3. Copied .next/static into the standalone output and ran node .next/standalone/server.js on port 43981. |
| Client bundle marker scan | No matching files for the five CI marker patterns. This is a limited string check. |
| Playwright against standalone | Three workers, retries disabled. Empty database after migration 73 passed, 15 skipped, 14.3 s. Seeded database 73 passed, 15 skipped, 11.9 s. |
| Supplemental mobile | Copied responsive.spec.ts in the audit workspace and removed only the skip condition. 15/15 passed under mobile-390, 5.5 s. Combined seeded coverage 88/88 project cases across two runs. |
| Additional Chromium checks | 33 route/locale combinations, 165 viewport observations, no overflow, wrong document language, missing or duplicate H1, or recorded page exceptions. |
| Extra browser smoke | Available WebKit 2405 returned 200 at 375 px with one H1, two categories and no overflow. Pinned builds were absent. Alternate Firefox 1586 crashed creating a page, so Firefox remains unverified. |

The prior report gave 90.97% lines and 79.03% branches. This run was 1.68 and 2.66 percentage points lower respectively. Both remain above 80/75. Compare exact commits, Node versions, generated files and coverage inclusion rules before calling this a regression.

## What a user can actually do

| Routes | Verified behavior | Remaining scope |
| --- | --- | --- |
| / | HTTP 200. Two linked categories after seeding in en, si and ta. | Validate category content and counts with richer fixtures. |
| /marketplace, /makers, /saved | HTTP 200. Placeholder views. | M3 catalog, actual filtering and saved items. |
| /sell, /bag, /journal | HTTP 200. Placeholder views. | M2 onboarding, M4 bag, M5 journal. |
| /account, /shop/overview, /admin/overview | HTTP 401 for guests in all three languages. | Real account, shop membership, grant, MFA and denial journeys in M2. |
| /missing-audit | Localized HTTP 404 in all three languages. | Retest after locale routing. |

Widths were 320, 375, 768, 1024 and 1440 CSS pixels. The suite also checks keyboard navigation, focus, surface contrast, reduced motion and selected axe scans. Automated tests cannot validate translation quality or establish full WCAG conformance.

The service files under src/modules for feedback, finance, fulfillment, inventory, orders, reporting and tenancy currently export empty modules. Catalog and identity contain working foundation logic. Marketplace category links reach an existing page, but src/app/marketplace/page.tsx currently renders ComingSoon. No real purchase, payment, fulfillment, refund or payout was tested or scored as completed.

## Compliance reconciliation

The register reports 61 verified, 43 implemented but unverified, 76 partial, 96 planned, 1 blocked and 48 N/A. The 277 non-N/A controls include future milestones. The milestone column contains 81 M1, 61 M2, 39 M3, 8 M4, 11 M5, 77 M6 and 48 without a milestone.

**53/81 = 65.4%** of M1-tagged rows carry verified status. Another 27 are unverified and one is partial. This is a register statistic, not a measured feature completion percentage. Later tags can include work already started in M1. The register needs separate fields for applicability now and final delivery milestone.

| Guide | M1 verified / tagged | Open M1 IDs |
| --- | --- | --- |
| 01 Coding | 4/9 | CODE01, CODE02, CODE03, CODE09, CODE11 |
| 02 Structure | 4/6 | FS03, FS09 |
| 03 Security | 11/17 | D01, D02, D04, O01, SD01, SD02 |
| 04 Performance | 4/12 | F16, B01, B02, D05, D13, K01, K06, E07 |
| 05 Database | 4/8 | DD02, DD03, DBM03, DBM04 |
| 06 API | 3/4 | API03 |
| 07 Errors | 3/3 | None tagged open |
| 08 Forms | 0 tagged | Validate the existing preference inputs separately from later forms |
| 09 QA | 3/3 | QA09 startup defect tracked under M2 |
| 10 SEO | 7/8 | SEO15. SEO08 separately blocked under M3 |
| 11 UI | 10/11 | UX13 |

## Prioritized follow-up

### High priority before sign-off

1. **Correct overbroad verification claims.** In docs/standards-compliance.md, 03/A02 cites a salted hash test while compromised-password checking remains open. 03/A04 cites cookie flags while rotation and idle expiry remain future work. Split evidence by behavior or mark partial. Recompute totals. Do not silently promote all passing test files into verified controls.
2. **Run hosted CI on the pinned Node 24 runtime.** This audit reused installed dependencies on Node 26.15.0. Run npm ci on a clean runner, migrations, database tests, coverage, build, standalone smoke and browser suites. Confirm required branch checks and reviewer settings for 03/O01. Record the run and commit. Check whether Next.js regenerates AGENTS.md on a future development start.
3. **Close the M1 evidence gaps.** Assign each of the 28 open M1 IDs an owner and evidence method. For design judgments use documented review, and keep their status consistent with the register's verification rule. Reproduce QA09 immediately after controlled file edits. Capture first-failure diagnostics without automatic retries.
4. **Make browser testing representative.** The CI workflow lacks a seed step before browser testing. tests/e2e/seo.spec.ts checks existing links but does not assert a populated category set. Add separate empty and seeded tests. Assert both known category labels, expected destination slugs and localized names. Keep the real filter journey scheduled for M3.
5. **Resolve spec drift.** The PDF still contains requestId while the application error contract uses traceId. Review tracked DOCX edits, distinguish any intentional field differences and regenerate the PDF. Keep both tied to the reviewed revision.

### M2 and later

- Decide SEO08 before public catalog work. If approving /en, /si and /ta, test direct links, preference fallback, alternate language links, canonical URLs, private routes, locale switching, sitemap and legacy URLs together.
- Keep platform access closed until MFA and grants are tested. src/modules/identity/service.ts explicitly supplies mfa false. Verify buyer, owner, shop staff, suspended accounts and separate tenants with real sessions. Test password reset, email verification, idle expiry, logout and permission changes.
- Confirm the production mail provider, storage configuration and trusted ingress before relying on them. Exercise recovery against disposable hosted data with separate identities. Record actual RPO and RTO. Keep real credentials outside source control.
- Re-run the supported Firefox build, perform real-device and screen-reader checks and arrange native Sinhala and Tamil review. Measure production field responsiveness and load under realistic traffic after deployment.

## Local performance

40 measured requests per route after warm-up. These measurements use localhost and a small local database. They cannot predict Neon or public internet latency.

| Route | p50 | p95 |
| --- | ---: | ---: |
| / | 5.1 ms | 7.2 ms |
| /api/v1/health | 2.1 ms | 2.9 ms |
| /marketplace placeholder | 4.5 ms | 6.4 ms |

First-load gzip sizes were 196,999 bytes JS, 5,650 CSS and 6,104 HTML. Three-run browser medians were 720 ms mobile LCP, 124 ms desktop LCP and zero CLS on both profiles. Mobile load measured 2,443 ms. No field INP or production availability conclusion follows.

## Handoff

First reconcile the 28 M1 rows and the two later security claims. Run clean Node 24 CI with both empty and seeded standalone browser checks. Correct the documentation, investigate QA09 and record exact test evidence. Return a changed-file list, unresolved items and a fresh go/no-go decision before opening privileged functionality.

No original project files were edited. Audit services were stopped. Hosted GitHub, Neon, R2, email, live payment providers, current registry vulnerability data and production infrastructure were outside the executed tests. The earlier npm audit result was not independently reproduced.
