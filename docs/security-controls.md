# Security control map

Status of the controls in [03-security-mechanism.md](guidelines/03-security-mechanism.md) for this repository. Use the IDs in issues, commits and test names. Statuses: **Implemented** means code and an automated test exist. **Partial** means the foundation is in place but the feature is incomplete. **Planned** gives the milestone. A status here is not a release sign-off; follow section 11 of 03-security-mechanism.md for release evidence.

Last updated: 2026-12-20 (Milestone 1).

## Attack categories

| Category           | Attacks                                                                            | Where it's handled                                                                                                                                                                                                            | Status                                                                   |
| ------------------ | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Injection          | SQLi (P01), NoSQLi (P02), command (P05), template (P10)                            | Prisma parameterized queries only, no `$queryRawUnsafe`; Zod schemas reject objects where scalars are expected; no shell execution; React renders user data as text                                                           | Implemented (rule), tests per endpoint from M2                           |
| Browser            | XSS (P03), CSRF (P04), clickjacking and open redirects (P11)                       | Nonce CSP with `strict-dynamic` (`src/lib/security/headers.ts`); `frame-ancestors 'none'` + `X-Frame-Options: DENY`; same-origin check on unsafe `/api` methods (`src/proxy.ts`); SameSite HttpOnly cookies; `safeReturnPath` | Implemented: `security.test.ts`, `tests/e2e/smoke.spec.ts`               |
| Backend            | SSRF (P06), deserialization (P08), path traversal (P07), XXE (P09)                 | No server-side fetching of user URLs; JSON only, parsed through fixed Zod schemas; storage keys generated server-side; no XML parsing                                                                                         | Implemented (design), SSRF guard added if a URL-fetching feature appears |
| File security      | ZIP bombs (P19), Zip Slip (P20), malicious uploads (P21–P22)                       | Archives rejected by default; MIME allowlist per purpose + magic-byte match; size caps; files quarantined until Sharp re-encodes them (`src/lib/security/upload.ts`)                                                          | Partial: checks and tests done, upload pipeline in M3                    |
| Authentication     | Brute force and credential stuffing (P14), session hijacking (P15), phishing (P16) | Better Auth with rate limits; Argon2id; 10–128-character passwords; HttpOnly Secure SameSite cookies; sessions revoked on password reset; Super-admin flagged for MFA                                                         | Partial: MFA, step-up auth and breached-password check in M2             |
| Authorization      | IDOR and BOLA (P13), privilege escalation and mass assignment (P17)                | Deny-by-default `authorize()` with tenant scope (`src/lib/authz/policy.ts`); repositories require owner or shop predicates; one-time admin bootstrap; operation-specific Zod input                                            | Implemented (core): `policy.test.ts`; per-endpoint T01–T03 from M2       |
| Malware            | Viruses, ransomware, trojans, spyware, rootkits, cryptojacking (P23–P26)           | Uploads never executed or served from quarantine; images re-encoded; managed hosting with no SSH; backups isolated from the runtime identity                                                                                  | Planned M3 (scanning), M6 (backup and restore drill)                     |
| Infrastructure     | DDoS (P30), zero-day (P28), MITM (P31)                                             | Per-IP API rate limits and bounded memory; request body limits; TLS with `sslmode=verify-full` to Neon; HSTS in production; feature flags for simulation                                                                      | Partial: CDN/WAF in front of the host before pilot                       |
| Software integrity | Supply chain (P27), misconfiguration (P29), fileless (P25)                         | Committed lockfile; `npm ci`; actions pinned by SHA; Dependabot; dependency review; `npm audit`; CodeQL; gitleaks; Zod-validated env that refuses demo access in production; `poweredByHeader: false`                         | Implemented: `.github/workflows`                                         |

## Checklist status

| Control                                            | Status      | Evidence or next step                                                                    |
| -------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------- |
| D03 Permission matrix                              | Partial     | Spec permission matrix A001–A116 → `src/modules/*/policy.ts` per milestone               |
| F01 Server-side validation                         | Implemented | Zod at every boundary; `env.ts`, Server Actions                                          |
| F03 No secrets in bundles                          | Implemented | CI step "No secrets in client bundles (T08)"; source maps off                            |
| F04 HTTPS, CSP, nosniff, Referrer-Policy           | Implemented | `src/proxy.ts`, e2e smoke test                                                           |
| A02 Argon2id                                       | Implemented | `src/lib/security/password.ts`                                                           |
| A03 Rate-limit auth, short single-use reset tokens | Partial     | Better Auth rate limit, 30-minute reset, session revocation; per-account throttles in M2 |
| A04 Secure session cookies                         | Implemented | `src/lib/auth.ts`                                                                        |
| A05 CSRF                                           | Partial     | Origin check implemented; spec X-CSRF-Token + Idempotency-Key in M2                      |
| A09 RBAC + ownership + tenant                      | Partial     | Policy core done; repositories per module                                                |
| A10 Protected admin enrollment                     | Implemented | `src/jobs/bootstrap-admin.ts` (one-time, audited)                                        |
| B01 Schemas, allowlisted fields                    | Implemented | `src/lib/domain/values.ts`                                                               |
| B05 Server-side pricing, transitions, idempotency  | Partial     | `money.ts`; `Idempotency` table and CHECKs; checkout in M4                               |
| B07 Safe errors with request IDs                   | Implemented | `src/lib/errors.ts`, `errors.test.ts`                                                    |
| DB01 Encrypted DB connections                      | Implemented | `sslmode=verify-full` in `.env.example`                                                  |
| DB02 Separate runtime and migration roles          | Planned M6  | Create a Neon role without DDL rights for `DATABASE_URL`                                 |
| DB04 FKs, uniques, CHECKs                          | Implemented | `prisma/schema.prisma`, `prisma/sql/rules.sql`                                           |
| DB06 Private buckets, short signed URLs            | Partial     | `src/integrations/storage`; permission checks in M3                                      |
| O02 Lockfile, pinned actions, scanning             | Implemented | CI, CodeQL, Dependabot, gitleaks                                                         |
| O04 Security logging with redaction                | Partial     | Pino redaction; `Audit` and `SecurityEvent` tables, writers in M2                        |
| O06 Backups, RPO and RTO                           | Planned M6  | Neon point-in-time restore + R2 restore drill                                            |
| P12 CSV formula injection                          | Implemented | `src/lib/security/csv.ts`                                                                |

## Release rule

Hold any release with an open account bypass, cross-tenant exposure, leaked active secret, unauthorized write or failed recovery of critical data (03-security-mechanism.md section 11).
