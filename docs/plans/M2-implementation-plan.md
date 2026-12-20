# Milestone 2 implementation plan: Identity and shops

Status: **Approved by the owner on 2026-12-20, in execution.** Prepared 2026-12-20 from repository HEAD `1be6e6f`.

## Owner decisions (2026-12-20)

These override the recommendations in section 11 where they differ.

| ID  | Decision                                                                                                                                                                          |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Push the M1 stabilization commits after verifying the remote, the outgoing commits and the absence of sensitive files. Run hosted CI and fix legitimate failures. Done in Phase 0 |
| D2  | Branch protection: required CI checks, no force pushes, no deletion. Temporary reviewer exception documented (ADR-021). The owner continues to commit directly on `main`          |
| D3  | Private seller evidence uploads are in M2                                                                                                                                         |
| D4  | Offline common and breached password list, with documented provenance, licensing and update procedure                                                                             |
| D5  | Social sign-in deferred                                                                                                                                                           |
| D6  | MFA required for every platform privileged account. Optional for ordinary shop users                                                                                              |
| D7  | Passkeys deferred to M6                                                                                                                                                           |
| D8  | Session and step-up timings approved as proposed in ADR-014                                                                                                                       |
| D9  | Address management deferred to M4                                                                                                                                                 |
| D10 | Keep the existing email provider abstraction. Hosted email configuration waits for owner confirmation. Safe local email testing only                                              |
| D11 | Specification changes stay tracked for owner review                                                                                                                               |
| R6  | Evidence retention is **configurable**. Placeholder values are pending owner confirmation of the policy                                                                           |

### Additional owner requirements

1. Preserve all M1 functionality and engineering standards.
2. Protect privileged MFA recovery against unauthorized resets, self-approval and privilege escalation.
3. Lower-privileged staff can never reset or take control of higher-privileged accounts.
4. Cross-tenant isolation is tested with multiple independent shops, owners, staff and customers.
5. Concurrency, duplicate submission, invitation expiry and session revocation are tested.
6. Private evidence has retention, access control, quarantine and deletion procedures.
7. All 325 guideline entries keep accurate evidence.
8. English, Sinhala and Tamil across pages, forms, emails and validation messages.
9. `PLATFORM_CONSOLE_ENABLED` defaults to off. No privileged production access without explicit owner approval.
10. Separate commits per logical phase, with regression checks after each.
11. Tests and security controls are never weakened to pass CI.
12. No public deployment, service purchase or production infrastructure change without owner approval.

Inputs read for this plan:

- Master Specification Release 1.1 (`docs/architecture/Piththala-Master-Specification.docx`, all pages including the screen, permission, data and acceptance registers)
- The 11 guides in `docs/guidelines/`
- `docs/standards-compliance.md` (325 rows)
- `docs/security-controls.md`, `docs/threat-model.md`, `docs/database.md` and `docs/decisions.md` (ADR-001 to ADR-012)
- `Piththala-M1-Audit.md`
- The current code: `src/lib/auth.ts`, `src/lib/authz/*`, `src/modules/identity|tenancy/*`, `src/proxy.ts`, `prisma/schema.prisma` and `prisma/sql/rules.sql`

M1 stays open. This plan keeps formal M1 sign-off open until the items in section 3 are completed or dispositioned. It removes or weakens nothing from M1: no architecture, control, test or standard.

---

## 1. What M2 must deliver

### 1.1 Exit condition (spec p.14)

> Implement users, grants and shop boundaries. A separate reviewer can approve an applicant. Shop A cannot access Shop B. Complete provider enrollment when selected.

### 1.2 Acceptance gates that M2 closes (spec p.16)

| Gate                     | M2 portion                                                                                                                                                  | Remaining for later                                        |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| **A01 Identity**         | All of it: sign-in, recovery, suspension, session revocation, MFA, authorized workspace navigation, and development access disabled in the production build | None                                                       |
| **A02 Isolation**        | Shop A, Shop B, scoped staff, buyer and moderator, tested against every M2 resource: direct requests, counts and team or application files                  | Exports (M5), catalog files (M3) and price privacy (M3/M4) |
| **A03 Seller lifecycle** | Submit, request changes, resubmit and approve. The applicant gains access only on approval                                                                  | Submit and publish a variant, and category counts (M3)     |

### 1.3 Integrated scenarios that M2 proves (spec "Acceptance / integrated scenarios")

| Scenario                    | M2 form of the test                                                                                                                                         |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| X10 Tenant tampering        | A Shop A session sends Shop B identifiers in the URL, body and team/invite/profile requests. No foreign data or counters leak, and blocked access is logged |
| X11 Revoked membership      | Remove a grant while the shop UI is open, then retry. The next request is denied and the UI clears restricted data. Finance export joins in M5              |
| X14 Profile lifecycle       | Lose the MFA device, recover through the approved path and revoke prior sessions. Old sessions fail and the audit records the result                        |
| X15 Access hygiene          | Self-grant and suspension of the last active Super-admin are both denied. The last privileged recovery path stays intact                                    |
| X19 Accessibility (partial) | Complete sign-in, MFA, the seller application and the approval journey by keyboard and screen reader                                                        |
| X20 Localization (partial)  | Auth, account, seller, staff and validation messages work in en/si/ta with no untranslated system messages                                                  |
| X27 Production guard        | A production build with demo access, seed or test accounts fails closed. No test account can hold production access                                         |

### 1.4 Operations in scope

The spec pages are the screen register. B cases are defined in the spec's companion matrix. Each one becomes an automated negative test under the same ID.

| Page | Action                                              | Scope (spec p.19)     | M2 positive (T) and key boundary (B) checks                                                                                      |
| ---- | --------------------------------------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| P06  | A010 Register                                       | public                | Enrollment starts. An existing email gets the identical response, with nothing disclosed                                         |
| P06  | A011 Sign in                                        | public                | Return path stays internal. External or `//` redirects are rejected                                                              |
| P06  | A012 Finish sign-in                                 | public                | Session rotates. MFA challenge for enrolled users. Replay of a used challenge is rejected                                        |
| P06  | A013 Recover access                                 | public                | Identical acknowledgement for known and unknown emails. Throttled                                                                |
| P07  | A014 Open account                                   | self                  | Counts are this user's only. No workspace link appears without a grant                                                           |
| P07  | A015 Save profile                                   | self                  | Name and locale persist. An injected `role`, `state` or `grants` field is rejected (T03, P17)                                    |
| P07  | A016 Sign out                                       | self                  | Session revoked server-side. Back navigation shows no private data (F05)                                                         |
| P08  | A017 Manage security                                | self                  | Password change, email verification and MFA enroll or recover. Assurance is rechecked on return                                  |
| P08  | A018 View sessions                                  | self                  | Current device marked, expiry shown. No token values                                                                             |
| P08  | A019 Revoke session                                 | self                  | Selected device loses access. Another user's session ID gives 404                                                                |
| P16  | A041 View notices / A042 Mark read                  | self                  | Unread badge matches records. A repeat read is idempotent. A foreign notice gives 404                                            |
| P17  | A043 View application                               | self                  | Own records and applicant-visible reasons only. No internal notes                                                                |
| P17  | A044 Save draft                                     | self                  | Version 0 creates. Only editable states accept changes. Foreign evidence is rejected                                             |
| P17  | A045 Submit or resubmit                             | applicant             | A verified applicant with complete evidence enters the queue. No seller access yet                                               |
| P17  | A046 Withdraw                                       | applicant             | Leaves the queue. An approved application returns 409                                                                            |
| P18  | A047–A049 Evidence upload and viewer                | self / file           | **Only if decision D3 brings evidence into M2.** Private, quarantined, owner or assigned reviewer only                           |
| P19  | A050 Open workshop                                  | shop.member           | Entry and task shell filtered by grant. Inventory-only staff see no revenue or address widgets                                   |
| P27  | A070 Open settings / A071 Save profile              | shop.configuration    | A complete profile moves an approved shop SETUP → ACTIVE. A suspended shop stays suspended                                       |
| P28  | A073–A075, A077 Team, invite, cancel, change access | owner                 | Single-use hashed invitation. No platform or owner grants. Removing a grant denies the next request. The owner cannot be changed |
| P28  | A076 Accept invitation                              | self                  | Verified email must match. Expiry enforced. A reused token is rejected                                                           |
| P29  | A078 Open overview                                  | platform.overview     | Distinct users, buyers, shops and pending applications. No financial series (finance grant, M5)                                  |
| P30  | A079–A081 List, inspect, decide applications        | platform.applications | Approve once, creating exactly one shop and owner membership. The applicant cannot review their own submission                   |
| P31  | A082–A084 Find, inspect, update shops               | platform.shops        | Suspend blocks discovery and new checkout and holds payables later. Restore needs approval. `PLAN` waits for plans (M6)          |
| P39  | A103 Inspect accounts                               | platform.users        | No credential or recovery material in the response                                                                               |
| P39  | A104 Change status                                  | platform.users        | Suspension invalidates sessions. The last active Super-admin is protected                                                        |
| P39  | A105 Assign platform grants                         | root                  | Self-escalation and removal of the last administrator are rejected. Old and new grants are audited. Fresh MFA required           |

### 1.5 Deliberately not in M2

Each item below waits for the milestone that owns its data.

| Item                                                         | Milestone | Reason                                                                                                             |
| ------------------------------------------------------------ | --------- | ------------------------------------------------------------------------------------------------------------------ |
| A020, A106, A107 Privacy requests                            | M5        | Needs the retention policy by record class (spec p.11, threat model D02). The request form arrives with the policy |
| A021–A023 Address book                                       | M4        | Only checkout consumes addresses. Move it to M2 if you want it earlier                                             |
| A114, A115 Audit and security viewers                        | M5        | M2 **writes** every audit and security event and tests the rows. The read consoles are spec M5 "platform audit"    |
| A072 Delivery rules, A084 `PLAN`, A110–A113 Policy and plans | M4 / M6   | Shipping and plans belong to commerce and operations                                                               |
| Guest-cart merge in A012                                     | M4        | No cart exists yet. A012 gets a merge hook that does nothing until M4                                              |

---

## 2. Current baseline relevant to M2

| Area          | Already in place                                                                                                                              | Gap M2 must close                                                                                                                                                                                            |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Identity      | Better Auth 1.7.31 email/password with Argon2id. 30-minute reset tokens. Sessions revoked on reset. HttpOnly SameSite=Lax cookies             | No sign-in or registration UI, no MFA, no security events, no breached-password check (A02)                                                                                                                  |
| Sessions      | 7-day `expiresIn`, 1-day `updateAge`                                                                                                          | **Sliding expiry with no absolute cap.** Better Auth refreshes `expiresAt` on use, so a session used daily never ends (A04). `Session.assurance` and `User.sessionVersion` exist but nothing writes them     |
| Enumeration   | Password reset already returns a generic response                                                                                             | **Sign-up discloses existing emails outside production.** Better Auth returns the generic duplicate response only when `requireEmailVerification` is on, and that is `NODE_ENV === "production"` only (A010) |
| Authorization | `Actor` built from DB records each request. Deny-by-default `evaluate()`. `guardPage()` gives 401/403. Policy unit tests                      | `identityPolicy` and `tenancyPolicy` are empty. `currentActor()` hard-codes `mfa: false`, so platform pages are closed. This is correct today and must stay so until Phase 4 passes                          |
| Tenancy       | Schema for Application, Decision, Shop, Membership, ShopGrant and Invitation. Composite tenant FK pattern. One-open-application partial index | Tenancy service and repository are empty. No CHECKs on role, state or decision values. No one-owner-per-shop rule                                                                                            |
| CSRF          | Same-origin check on unsafe `/api` methods. Server Action origin check                                                                        | Spec p.19 `X-CSRF-Token` + `Idempotency-Key` on writes is not built (A05)                                                                                                                                    |
| Rate limiting | In-process fixed window for `/api`. Better Auth in-memory 30/min                                                                              | Per-instance only. No per-account sign-in throttle (P14)                                                                                                                                                     |
| Audit         | `Audit` (append-only trigger) and `SecurityEvent` tables. The bootstrap CLI writes one audit row                                              | No writers in services (O04)                                                                                                                                                                                 |
| Mail          | Resend adapter with a console sink                                                                                                            | Mail is sent inline from auth callbacks. No outbox or retry (CODE12/13, spec p.9 "Retry email independently")                                                                                                |
| i18n          | `/en`, `/si`, `/ta` URLs (ADR-011). Message parity test                                                                                       | All M2 UI strings and validation messages need three languages and native review                                                                                                                             |

---

## 3. Outstanding M1 items that affect M2

These stay on the M1 sign-off list. Items marked **Blocks M2** are prerequisites for M2 coding. The rest run alongside it.

| #   | Item                                                                                                                                                                                                | Effect on M2                                                                               | Owner                       | Proposed handling                                                                                |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------- | ------------------------------------------------------------------------------------------------ |
| 1   | **Local `main` is 5 commits ahead of `origin/main`.** The M1 stabilization commits, including the empty/seeded/Firefox CI changes, have never run on hosted CI. The last hosted CI run is `b88476b` | **Blocks M2.** M2 must start from a hosted-green baseline                                  | Repository owner (push)     | Push, then watch CI, CodeQL and the e2e matrix. Fix any failure before M2 code (03 O01, 09 QA06) |
| 2   | **`main` has no branch protection** (GitHub API: "Branch not protected")                                                                                                                            | Every M2 change to auth and grants should need green checks before it lands                | Repository owner            | See decision D2                                                                                  |
| 3   | Spec tracked changes (ADR-010 traceId, ADR-011 locale URLs) are not yet accepted by the owner                                                                                                       | M2 adds amendments of its own (section 5). Approval should cover all of them in one review | Owner                       | Accept or reject the M1 changes now. M2 amendments go into the same docx as tracked changes      |
| 4   | Outside review of D01, D02, D04, SD01 and SD02 (threat model)                                                                                                                                       | M2 adds trust boundaries: mail, MFA, invitations, applicant evidence                       | Engineering lead + reviewer | Update `threat-model.md` in Phase 1. One outside review then covers M1 and M2                    |
| 5   | QA09: one unreproduced Vitest startup failure                                                                                                                                                       | M2 multiplies DB-backed and browser tests. Flakiness would hide auth regressions           | Engineering lead            | Reproduce after controlled file edits in Phase 0. Record the first failure without retries       |
| 6   | 16 M1 rows "Implemented but Unverified" that rest on review (CODE01/02/03/09/11, FS09, D04/D05/D13, DD02, DBM03/04, D01/D02/SD01/SD02)                                                              | No functional block. M2 schema work exercises DD02 and DBM03                               | Engineering lead            | Record each review in the register as M2 phases touch it. Do not promote without evidence        |
| 7   | Mail provider not configured (console sink only). Resend's shared sender delivers only to the account owner's address                                                                               | Verification, reset and invitation mail cannot reach testers on a hosted environment       | Owner (Resend domain + key) | CI and local use a capture sink. Hosted testing needs a verified sending domain. See D10         |
| 8   | R2 not provisioned                                                                                                                                                                                  | Needed only if evidence uploads are in M2 (D3)                                             | Owner                       | Local disk adapter for development and CI. R2 for hosted                                         |
| 9   | Native Sinhala and Tamil review                                                                                                                                                                     | M2 roughly doubles the message catalogue, including security wording                       | Owner (reviewers)           | Draft translations ship flagged. Review before the pilot                                         |
| 10  | Coverage measures a configured subset                                                                                                                                                               | Services and policies must be in scope                                                     | Engineering lead            | Add `src/modules/**` to coverage in Phase 2. Keep 80/75 thresholds                               |

---

## 4. Design decisions for M2

Each item below becomes an ADR in `docs/decisions.md` before its phase starts.

### ADR-013 Identity flows on Better Auth (amends spec A010–A013)

The spec writes A010–A013 as a delegated provider flow ("state and PKCE"). Piththala's provider is Better Auth email/password (ADR-004), so:

- `/api/v1/auth/register|start|complete|recover|logout` are thin adapters over Better Auth server APIs. They keep the spec contract: identical responses, safe return path and rotation. A08 (OIDC with PKCE) is **Not Applicable** until a social provider is selected (decision D5).
- **Email verification is required in every environment.** That gives the generic duplicate-email response everywhere, and `onExistingUserSignUp` sends a "you already have an account" mail instead of an error (A010, A03). Tests read the mail capture sink.
- Recovery keeps Better Auth's generic response. The response time is equalized because mail goes through the outbox, a short DB write, never inline delivery.
- Breached and common passwords are rejected at registration, reset and change (A02, decision D4).

### ADR-014 Sessions, assurance and step-up

- **Idle expiry** is Better Auth's sliding `expiresIn`. An **absolute cap** is enforced in `currentActor()` from `session.createdAt`, and an over-age session is deleted. Proposed defaults (D8):

  | Session                                 | Idle   | Absolute |
  | --------------------------------------- | ------ | -------- |
  | Ordinary                                | 7 days | 30 days  |
  | Holder of any platform grant            | 30 min | 12 h     |
  | Step-up freshness for sensitive actions | —      | 10 min   |

- `Session.assurance` becomes `PASSWORD` or `MFA`, and new `Session.assuredAt` records the time. Both are written only by a server hook on successful two-factor verification. `currentActor()` derives `mfa` from them. **The hard-coded `mfa: false` is replaced only in Phase 4, after the MFA gate tests pass.**
- **Rotation:** sign-in and MFA completion issue a new token (Better Auth behaviour, verified by test). Platform grant changes, suspension, password change and MFA reset revoke all of the target user's sessions. Shop grant changes take effect on the next request, because the actor is rebuilt from the DB each time. They do not sign the user out of their buyer identity.
- `cookieCache` stays disabled so revocation is immediate (tested: T04).

### ADR-015 MFA and recovery

- TOTP plus single-use backup codes through Better Auth's `twoFactor` plugin. Secrets are encrypted at rest by the plugin, and its built-in failure counter and lockout apply.
- **Required** for any user holding a platform grant (`mfaRequired`, set when the grant is assigned). Platform consoles require `assurance = MFA`. **Optional** for shop owners and staff (D6).
- Recovery paths. Email alone never removes MFA (P16):
  1. A backup code signs in once, then forces re-enrollment and revokes the user's other sessions.
  2. **Assisted reset:** a different platform user with `users` grant and fresh MFA resets the target's MFA with a recorded reason. Sessions are revoked and re-enrollment is required at next sign-in. Audited.
  3. **Last Super-admin:** a one-time protected operator command, `npm run recover:mfa`, mirrors `bootstrap:admin`. It is audited and requires operator database access (X15 "last privileged recovery path").
- Disabling MFA or regenerating backup codes requires step-up.

### ADR-016 Write protection: CSRF token and idempotency (spec p.19)

- `X-CSRF-Token` for `/api/v1` writes is an HMAC of (session ID, purpose) with the server secret. It is delivered in a non-HttpOnly cookie for the same-origin client and compared in constant time. Server Actions keep Next.js origin protection plus a hidden token field. The existing same-origin check stays as the outer layer.
- `Idempotency-Key` is stored in the existing `Idempotency` table, keyed by (subject, operation, key), with a digest of the normalized input. An identical retry returns the stored response. A different input gives 409. Authority is rechecked before replay. Keys are never logged.
- Applies to every M2 write except Better Auth's own `/api/auth/*` endpoints, which keep the library's origin checks.

### ADR-017 Active shop scope

- A person can belong to several shops. The selected workspace is a plain `piththala_shop` cookie holding a shop ID. It is **untrusted**: every request validates it against `actor.shops`. A missing or invalid value falls back to the only membership or to a chooser. Changing it never creates a grant (spec p.2).
- Shop services take `shopId` explicitly and call `authorize({ scope: "shop", shopId, grant })`. Repositories put `shopId` in every `WHERE`. A record outside the scope returns **404**, not 403, so existence is not disclosed (spec p.10).

### ADR-018 Outbox and mail delivery

- Auth mail, invitations and decision notices are written to `Outbox` in the same transaction as the business change. `npm run jobs:outbox` (in `src/jobs/`) claims batches with a lease, sends through the `Mailer` interface, retries with jittered backoff and moves failures to `FAILED` after a cap. One message per `eventKey`. A mail failure never undoes the business change.
- The `Mailer` interface gets an in-memory capture implementation for tests (CODE13, CODE14).

### ADR-019 Shared rate limiting

- A PostgreSQL-backed limiter table replaces the in-process store behind the same `RateLimiter` interface. Better Auth is set to database storage. This removes the "per-instance only" risk before any multi-instance deploy.
- Per-account sign-in throttling (P14) counts failures by an HMAC digest of the normalized email, so no raw email is stored in throttle rows. Delays grow with failures; there is no permanent lockout. A separate service-wide failure counter flags spraying across many accounts.

### ADR-020 Privileged-access switch

- New env `PLATFORM_CONSOLE_ENABLED` defaults to `false`. When false, every `platform` and `root` requirement is denied regardless of grants or MFA. Production startup refuses `DEMO_ACCESS`, seed or simulator flags (X27).
- The switch is set to true only in environments where Phase 4 and Phase 7 evidence is recorded. That gives the owner a deliberate, auditable control over when privileged access opens.

---

## 5. Data model changes

All changes are additive: expand only, with no column removal (DBM03). Each lands as a reviewed Prisma migration plus matching `prisma/sql/rules.sql` entries, and is covered by `tests/db/integrity.test.ts`.

| Change                                                                                                                                                                  | Reason                                                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `TwoFactor` table (Better Auth plugin: `secret`, `backupCodes`, `userId`, `verified`, `failedVerificationCount`, `lockedUntil`) and `User.twoFactorEnabled`             | ADR-015                                                                                |
| `Session.assuredAt DateTime?`. CHECK `assurance IN ('PASSWORD','MFA')`                                                                                                  | ADR-014                                                                                |
| `RateLimit` table (key, count, window end) for Better Auth and the app limiter                                                                                          | ADR-019                                                                                |
| `SecurityEvent.subjectDigest String?` with an index on (kind, subjectDigest, createdAt)                                                                                 | Per-account throttling and failed sign-in counts with no raw email                     |
| CHECKs: `User.state`, `Membership.role`/`state`, `Shop.state`, `Application.state`, `Decision.decision`, `Token.purpose`, `PrivacyRequest.kind`/`state`, `Outbox.state` | Allowlists at the DB boundary (DB04, spec "Permitted choices")                         |
| Partial unique index: one `OWNER` membership per shop                                                                                                                   | "Prevent changing owner" (A077)                                                        |
| Trigger: `Decision.reviewerId <> Application.userId`                                                                                                                    | "Owner cannot review own submission" (A080), enforced in the DB as well as the service |
| Index `Invitation(shopId, email)` and partial unique index on one open invitation per (shop, email)                                                                     | No duplicate open invites                                                              |
| CHECKs: `version >= 1` on every M2 table that lacks one                                                                                                                 | Optimistic concurrency invariant                                                       |

`docs/database.md` gains the ER diagram for identity and tenancy, plus lifecycle, deletion and row-count notes (DD01).

---

## 6. Work breakdown

Each phase lands as focused commits of about 400 lines or fewer where practical (CODE11). Each commit carries its tests and register updates. A phase ends only when its exit check passes on hosted CI.

### Phase 0: M1 carry-over gate

1. Push the 5 local commits and get CI, CodeQL and both e2e fixtures green on hosted runners. Record run IDs in the register (O01, QA06).
2. Apply the branch-protection decision (D2).
3. Owner accepts or rejects the spec tracked changes (ADR-010, ADR-011).
4. Reproduce QA09 after controlled edits. Record it.

**Exit:** a hosted green run on the M2 starting commit.

### Phase 1: Design records and threat model

1. ADR-013 to ADR-020 in `docs/decisions.md`. Matching tracked amendments in the spec docx.
2. `threat-model.md` for M2 covers new flows (registration, MFA, recovery, invitations, applications, admin decisions), STRIDE rows and abuse cases. Abuse cases include invitation-token theft, self-approval, grant self-escalation, MFA-reset social engineering and tenant switching by cookie tampering.
3. `docs/contracts/permissions.csv`: the full A001–A116 × 7-role matrix transcribed from the spec. A unit test asserts that every M2 operation's policy matches it (D03).
4. Short spikes, kept only as tests:
   - Two-factor hook that sets assurance
   - Step-up freshness
   - Generic sign-up with verification required
   - Database rate-limit storage

**Exit:** ADRs reviewed by you. Spikes prove each Better Auth assumption, or the ADR changes.

### Phase 2: Shared foundations

1. Migration(s) from section 5, plus integrity tests.
2. **Service context:** `{ actor, tx, clock, traceId }` passed to services. An injected clock and mailer make time and mail testable (CODE06, QA04). Fixes FS02: the locale is passed in, not read inside the service.
3. **Audit and SecurityEvent writers** (`src/lib/audit/`):
   - Written inside the business transaction, with redacted before and after values and a reason.
   - Covers both allowed and denied outcomes (O04, A10). Denials are recorded without personal data.
   - Log-injection-safe structured fields (P32).
4. CSRF token and idempotency helpers (ADR-016). Shared rate limiter (ADR-019). Outbox and `jobs:outbox` runner (ADR-018). Mail capture sink.
5. **Form kit** following ADR-009 (FORM01–FORM13):
   - One Zod schema per form, shared by React Hook Form and the server.
   - Error summary with focus. `aria-invalid` and `aria-describedby`.
   - Validation on blur and submit, never during IME composition.
   - Pending-state duplicate-submit guard. 422 `errors[].field` mapped to fields. Localized error keys.
6. `src/modules/**` added to coverage.

**Exit:**

- DB tests prove audit rows are append-only and written atomically: a failed transaction leaves no audit or outbox row.
- Idempotency replay and conflict pass (API08, API14).
- An outbox retry delivers once.

### Phase 3: Identity

1. Pages (all under `/en|si|ta`, server-guarded and translated): `/login`, `/register`, `/verify-email`, `/recover`, `/reset-password`, `/account` (A014/A015) and `/account/security` (A017–A019).
2. Header: account menu, sign out (A016), and a workspace switcher built from server grants only.
3. Registration applies email verification everywhere, the breached and common password block, and the A010 identical response.
4. Absolute and idle session expiry (ADR-014). Sign-out clears client state (F05). Sessions list shows device and expiry with no tokens. Revoking another user's session gives 404.
5. Suspension: `buildActor` already treats non-ACTIVE as denied. M2 adds session revocation on suspension and blocks sign-in for suspended accounts.
6. Security events: sign-in success and failure, sign-out, password change and reset, verification, session revoke.
7. `/api/v1/me`, `/me/sessions` and `/me/sessions/{id}/revoke` routes, plus OpenAPI entries.

**Exit:**

- A01 parts: sign-in, recovery, suspension and session revocation.
- T01 and T03 on every A014–A019 route.
- T04: a logged-out session and a consumed reset link both fail.
- P14 throttle test. P15: the pre-login cookie cannot access the session.
- A11y and responsive e2e on the new pages in three locales.

### Phase 4: MFA and step-up (privileged-access gate)

1. TOTP enrollment with QR code and manual key, verification and backup codes. `/login/two-factor` challenge with a backup-code alternative.
2. The session assurance hook. `currentActor()` reads `mfa` from the session. **Platform scope still also requires `PLATFORM_CONSOLE_ENABLED`.**
3. Step-up for: disabling MFA, regenerating codes, grant assignment, suspension and assisted MFA reset.
4. Recovery paths 1–3 from ADR-015, including the `recover:mfa` operator command and its tests.
5. A platform-grant holder without MFA is redirected to enrollment and denied every platform action.

**Exit (gate to open any privileged page):**

- A platform user without MFA is denied (403) every A078–A105 route.
- With MFA but a stale step-up, sensitive writes are denied.
- X14 passes.
- An email-only reset cannot bypass MFA (P16).
- 2FA brute force is locked out by the plugin counter.
- Assurance cannot be set by any client input.

### Phase 5: Seller onboarding

1. `/sell`: explanation, draft (A044), submit and resubmit (A045), withdraw (A046), timeline and applicant-visible reasons (A043). Notices on every decision (A041/A042).
2. Evidence, only if D3 brings it in: an `EVIDENCE`-purpose private upload through `src/lib/security/upload.ts` checks (signature, MIME, size), quarantine and a storage adapter. The viewer issues a short-lived link to the owner or the assigned reviewer only (A047–A049, X16).
3. `/admin/applications` and `[id]` (A079–A081). Claiming review records an `UNDER_REVIEW` decision and assigns the reviewer. Decisions require a reason. Internal notes are never shown to the applicant. Self-review is rejected in the service and by DB trigger.
4. **Approval** in one serializable transaction creates the shop (`SETUP`), the OWNER membership and an audit record. It is idempotent, so a second approval gives 409 and still exactly one shop exists.
5. `/shop/settings` A070/A071: a complete profile moves `SETUP` → `ACTIVE`.

**Exit:**

- A03 application half: submit, request changes, resubmit and approve.
- The applicant gains shop access only after approval.
- Two reviewers approving concurrently produce one shop.
- A withdrawn application leaves the queue.
- A rejected applicant cannot open shop tools.

### Phase 6: Tenancy and team

1. Active shop scope (ADR-017). `/shop/overview` A050 is filtered by grant: an inventory-only member sees no revenue or address widgets.
2. `/shop/team`: view (A073), invite (A074), cancel (A075), change access or disable (A077) with confirmation listing removed permissions.
3. `/invite` accept (A076):
   - The token is 32 random bytes. Only its SHA-256 digest is stored.
   - Single use, enforced by a conditional update. Expiry enforced.
   - Verified email must match. Platform and owner grants can never be invited.
4. Tenancy repositories take `shopId` in every query. A lint or architecture test flags a tenancy repository function without a scope parameter.

**Exit:**

- **X10** with Shop A and Shop B across every M2 shop route and API.
- **X11** adapted to grant removal.
- Grant removal mid-session denies the next request.
- Invitation reuse, expiry and race (two simultaneous accepts, one winner).
- Owner protection.

### Phase 7: Platform administration

1. `/admin/overview` A078: distinct users, buyers, shops by state and pending applications. Each count links to a filtered queue.
2. `/admin/users` A103/A104 and grant assignment A105:
   - Root only, with fresh MFA and a reason.
   - Self-escalation and removal of the last administrator are rejected.
   - The last active Super-admin cannot be suspended.
   - Old and new grants are audited and the target's sessions revoked.
3. `/admin/shops` A082–A084: suspend and restore with a consequence preview and reason. Suspension removes discoverability. Hooks for checkout blocking and payable holds activate in M4/M5.

**Exit:**

- **X15**.
- T01 for each platform route without a grant, with a stale assurance and with the console switch off.
- Before and after audit values compared for every sensitive write.

### Phase 8: Verification and evidence

1. Full matrix test: each M2 operation × 7 roles (guest, buyer, applicant, shop admin, staff, super-admin, platform staff) asserts allow or deny as `permissions.csv` says. Service-level tests run on a real DB, plus API-level tests for at least the B case of each operation.
2. Integrated scenarios from section 1.3, run on the standalone server against empty and seeded fixtures in Chromium and Firefox.
3. Seed extended with fictional M2 personas:
   - Buyer
   - Applicant in draft and in submitted
   - Shop A owner and inventory-only staff
   - Shop B owner
   - Platform reviewer (applications grant)
   - Super-admin

   Test-only TOTP secrets live in the e2e fixture, never in the production path. X27 proves none can act in a production build.

4. OpenAPI 3.1 entries for every M2 route, with permissions, errors and examples. The contract test checks examples against schemas (API01, API10).
5. Accessibility (axe plus keyboard), responsive at 320/390/768/1440 and the localization parity test for every new page.
6. Register, security-control map, threat model and `database.md` updated with real run IDs. `docs/evidence/M2-acceptance.md` records build, environment, test identity, expected, actual and reviewer per gate (spec p.16).
7. M2 go/no-go note in the style of the M1 audit.

---

## 7. Security controls applied

| Control                                               | M2 implementation                                                                          | Evidence                                                         |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| A01 Provider and MFA for admins                       | Better Auth + TOTP. Required for platform grants                                           | Phase 4 gate tests                                               |
| A02 Password policy                                   | 10–128 characters, paste and managers allowed, breached and common list, Argon2id          | Unit tests for list hits and misses                              |
| A03 Throttle and generic recovery                     | Per-account and per-source limits. Identical responses. Single-use reset                   | e2e plus a DB limiter test                                       |
| A04 Session lifecycle                                 | Idle and absolute expiry, rotation, server-side logout and revocation                      | T04 and expiry tests with an injected clock                      |
| A05 / P04 CSRF                                        | Origin check + `X-CSRF-Token` + Server Action origin                                       | A missing, wrong-session or invalid token causes no change (T05) |
| A09 / P13 RBAC, ownership, tenant                     | Policy per operation, repository predicates, composite FKs, 404 for foreign records        | Matrix test, X10                                                 |
| A10 / P17 Step-up, no self-promotion, mass assignment | Fresh MFA. Operation-specific allowlisted Zod schemas (`.strict()`)                        | T03, X15                                                         |
| P11 Open redirect                                     | `safeReturnPath` on every `returnPath`, verification link and invitation link              | Existing tests plus auth-flow e2e                                |
| P15 Session fixation and replay                       | New token on sign-in and MFA. Used 2FA challenge rejected                                  | T04                                                              |
| P16 Recovery fraud                                    | Email cannot remove MFA. Assisted reset needs a second privileged person                   | Rehearsal test                                                   |
| P18 Races and duplicates                              | Serializable approval, conditional updates for invitation and token use, idempotency keys  | Concurrent DB tests                                              |
| O04 / P32 Security logging                            | Audit and SecurityEvent writers, redaction allowlist, trace ID                             | Rows asserted in tests. Synthetic-token redaction test (ERR11)   |
| F05 Sensitive responses                               | `Cache-Control: no-store` on private pages and APIs. Client state cleared on logout        | Header tests, back-button e2e                                    |
| K06 Cache correctness                                 | No shared caching of private pages. Verified after logout, account switch and role removal | e2e                                                              |

---

## 8. Compliance register plan

- **Targeted for closure in M2:** the 63 rows tagged M2. Each moves to Implemented and Verified only with a named passing test or run, following the register's existing rule. Rows that M2 only partly satisfies stay Partially Implemented, with the remainder named. The M2 audit lists any that cannot close and why.
- **New N/A dispositions with reasons:** 03/A06 (no JWTs), 03/A07 (no refresh tokens), and 03/A08 until a social provider is selected.
- **M1 review rows (section 3, item 6):** recorded as reviews happen. They are not promoted to Verified, because the register's own rule says review alone does not verify.
- **Structure, as the M1 audit recommended:** add an "Applies now" column alongside "Milestone", so register statistics stop mixing applicability with delivery. The `compliance:check` script is updated with it.

---

## 9. Multilingual requirements (en/si/ta)

- Every new page lives under `/en`, `/si` and `/ta` with server guards on each prefix. Private routes stay `noindex` and stay out of the sitemap.
- Every string is in all three catalogues. The existing parity test fails on any missing key. Error `messageKey`s cover every new error code.
- Email templates are localized from `User.locale`. Verification, reset and invitation links carry the recipient's locale prefix.
- Validation messages are translated. Sinhala and Tamil names and business names are accepted (FORM03). Passwords and tokens are never trimmed or case-folded.
- Unit and e2e fixtures include long Tamil labels at 320 px (UX15 open issue).

---

## 10. Risks

| Risk                                                                | Mitigation                                                                                 |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Better Auth internals (2FA hook, freshness) differ from assumptions | Phase 1 spikes prove each assumption in tests before the ADRs are final                    |
| Scope growth: M2 is the largest milestone in operation count        | Out-of-scope table (1.5). Phases deliver complete slices in order                          |
| Test runtime and flakiness grow with real sessions                  | Reused authenticated `storageState` per persona. QA09 investigated first. No retries in CI |
| Mail not deliverable on hosted environments                         | Capture sink for CI. Owner verifies a sending domain before hosted acceptance              |
| Privileged access opened by accident                                | ADR-020 switch, plus MFA, plus grants. Phase 4 gate                                        |
| Untranslated or poor si/ta security wording                         | Native review before the pilot. Drafts flagged in the catalogue                            |

---

## 11. Decisions needed from you

| #   | Decision                                                      | Recommendation                                                                                                                                                                         |
| --- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Push the 5 unpushed M1 commits and require hosted green first | **Yes.** It is Phase 0, step 1                                                                                                                                                         |
| D2  | Branch protection, given the direct-to-`main` workflow        | Protect `main`: required checks (CI jobs and CodeQL), no force-push or deletion. Required PR review formally **dispositioned as an accepted exception** until a second reviewer exists |
| D3  | Seller evidence uploads in M2 or M3                           | **M2, as a narrow private-evidence slice.** Local disk adapter for dev and CI, R2 for hosted. Without it, A045 "complete evidence" and A080 cannot be met as specified                 |
| D4  | Breached-password check                                       | **Bundled common and breached password list** (offline and deterministic, no third-party data flow). The HIBP range API stays an option later                                          |
| D5  | Social sign-in (OIDC) in M2                                   | **No.** Email/password + TOTP. A08 stays N/A until a provider is chosen                                                                                                                |
| D6  | MFA for shop owners and staff                                 | **Optional** in M2. Required for platform grants only, as the spec says                                                                                                                |
| D7  | Passkeys                                                      | **Defer to M6** (`@better-auth/passkey` is not installed). TOTP meets the spec                                                                                                         |
| D8  | Session timings                                               | Defaults in ADR-014: 7 d / 30 d ordinary, 30 min / 12 h platform, 10 min step-up                                                                                                       |
| D9  | Addresses (A021–A023) in M2                                   | **No, M4**, next to checkout                                                                                                                                                           |
| D10 | Mail provider and sending domain for hosted testing           | Confirm Resend and verify a domain before Phase 8 hosted acceptance                                                                                                                    |
| D11 | Spec approval                                                 | Review the M1 tracked changes now, and the M2 amendments (ADR-013/014/017/020) at the end of Phase 1                                                                                   |

---

## 12. Definition of done for M2

- Every operation in 1.4 has a service, policy, repository scope, route and/or Server Action, localized UI, an OpenAPI entry, a T test and a B test, all passing on hosted CI.
- Gates A01, A02 (M2 portion) and A03 (application portion) recorded in `docs/evidence/M2-acceptance.md` with build, environment, persona, expected, actual and reviewer.
- X10, X11, X14, X15 and X27 pass. X19 and X20 pass for the M2 journeys.
- Privileged access opens only with MFA, grants and the console switch, each proven by tests.
- The register, security map, threat model and database docs are updated with real evidence. No row is promoted without it.
- An M2 audit and go/no-go note is written. M1 sign-off items remain tracked separately until closed or dispositioned.
