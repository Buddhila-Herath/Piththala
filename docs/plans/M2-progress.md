# M2 progress and handover

Status of Milestone 2 (Identity and shops) when work paused on 2026-12-21. Use this file to resume on any machine. The full plan is [M2-implementation-plan.md](M2-implementation-plan.md); decisions are in [../decisions.md](../decisions.md).

## Phase status

M2 has 9 phases, numbered 0–8.

| Phase | Scope                                                                                               | Status                                                                                                               |
| ----- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 0     | First hosted CI run, branch protection                                                              | Done (`dcce28e`)                                                                                                     |
| 1     | ADRs, threat model, permission matrix                                                               | Done (`8520eec`; CI 50661628528, CodeQL 50661628375)                                                                 |
| 2     | Shared foundations: schema, audit, CSRF, shared rate limits, mail outbox, form kit                  | Done (`a99bb2e`, fix `ca4310a`; CI 50664505193, CodeQL 50664505166)                                                  |
| 3     | Identity: register, confirm email, sign in, recover and reset, account and security pages, sessions | Pushed `c67c918`. Local checks all pass. Hosted CI 50668218377 was still running at pause; CodeQL 50668218224 passed |
| 4     | MFA (TOTP, backup codes), step-up, protected MFA recovery, platform console gate                    | Not started                                                                                                          |
| 5     | Seller onboarding with private evidence, quarantine and retention                                   | To do                                                                                                                |
| 6     | Shop workspaces, team invitations, tenant isolation                                                 | To do                                                                                                                |
| 7     | Platform administration: users, grants, shop suspension                                             | To do                                                                                                                |
| 8     | Verification across three test shops, acceptance evidence, M2 audit, M3 readiness recommendation    | To do                                                                                                                |

Phase 3 local evidence (2026-12-21): `npm run check` passes (283 unit tests, lint 0 errors and the 3 existing warnings). Coverage was 89.3% statements and 92.5% lines, measured just before one more unit test was added. `test:db` 42/42, `db:drift` clean, `compliance:check` 325 rows. Browser suites 250 passed per fixture (empty and seeded), no retries.

## Resume checklist

1. Check the Phase 3 hosted run: `gh run view 50668218377`. If a job failed, fix the cause in a separate commit. Never loosen a test or control to make CI pass.
2. Session cookie test (found 2026-12-21): register row 03/A04 cites `hardening.test.ts` for cookie flags, but that test covers only the preference cookie. Add a browser test that signs in and asserts the session cookie is `HttpOnly`, `SameSite=Lax`, `Secure` with the `__Secure-` prefix, and that no token appears in response bodies. Then correct row 03/A04.
3. Decide with the owner whether to hash session tokens at rest (Better Auth stores them as-is in `Session.token`). The planned M6 runtime role without broad table access is the other mitigation.
4. Then start Phase 4 as described in the plan.

Notes for Phase 4, from reading Better Auth 1.7.31's two-factor plugin:

- The library locks an account after 10 wrong codes, but only on the sign-in challenge. Step-up verification (a signed-in user confirming a code) counts nothing. Use the `stepUp` shared limit in `src/lib/security/shared-limit.ts`.
- Force `trustDevice` off. A remembered device must not skip MFA for platform accounts.
- Set `Session.assurance` and `assuredAt` after a successful code. `currentActor()` already derives `mfa` and step-up freshness from them (`src/lib/authz/session-policy.ts`).
- The `TwoFactor` table already exists (Phase 2 migration), including `verified`, `failedVerificationCount` and `lockedUntil`.
- Two-factor flows use Server Actions and `/api/v1/auth/complete`, because the library's own `/api/auth/*` routes are closed (ADR-013 amendment).

## Setting up another machine

- `git clone`, then `npm ci` on Node 24 (`.nvmrc`).
- `.env` is not in git and must stay out of it. Copy it to the new machine by a private route (not git, chat or email), or create it from `.env.example`.
- Browser tests need `npx playwright install chromium firefox`.
- `npm run test:db` and the browser suites need a local, disposable PostgreSQL 18 database. Set `TEST_DATABASE_URL` (and `DATABASE_URL`/`DIRECT_URL` for the browser run) to a localhost database, never Neon. The CI `e2e` job in `.github/workflows/ci.yml` shows the full environment, including `DEPLOYMENT_ENV=test`, `MAIL_TRANSPORT=capture`, an absolute `MAIL_CAPTURE_DIR` and `TRUST_PROXY=true`.

## Standing working rules

These come from the owner and apply to every phase:

- Commit and push directly on `main`, one logical phase per commit group, with regression checks after each phase.
- No `Co-Authored-By` or any other AI attribution in commit messages or PR descriptions.
- Apply the security guideline controls and cite their IDs (for example A05, P14, T01) in code comments and test names. Keep `docs/security-controls.md` and all 325 rows of `docs/standards-compliance.md` accurate, with named test evidence.
- `PLATFORM_CONSOLE_ENABLED` stays false by default. Never enable privileged production access without the owner's explicit approval.
- No public deploy, service purchase or production infrastructure change without approval.
- Keep English, Sinhala and Tamil on every page, form, email and validation message.
- Seed data and test accounts are fictional, on `.invalid` domains.

## Waiting on the owner

- Review the ADR-013 amendment that closes Better Auth's `/api/auth/*` routes (`docs/decisions.md`).
- Confirm the licence of the NCSC-derived common-password list (`data/passwords/PROVENANCE.md`).
- Confirm evidence retention values (placeholders until then).
- Hosted email (Resend) and R2 configuration stay pending (D10).
- Accept or reject the tracked specification changes (D11).
