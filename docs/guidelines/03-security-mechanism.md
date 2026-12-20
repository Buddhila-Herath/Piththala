# 03 - Security mechanisms and attack prevention for software projects

Use this template when designing a project, reviewing a pull request, preparing a release and operating the service. Copy it into each repository as 03-security-mechanism.md. Apply the sections that match your architecture. A static site can skip database controls. A mobile app with a hosted backend still needs API authorization.

| Project record | Fill in before review |
| --- | --- |
| Project, release and commit | |
| Environments and exposed services | |
| Engineering owner and reviewer | |
| Highest-risk data and operations | |
| Review date and next review | |

## How to use this checklist

1. During design, complete section 1 and identify applicable sections. Assign each control to someone who can change the system.
2. During development, use the control IDs in issues and test names. Check a box only after verifying the deployed configuration or implementation with evidence.
3. Before release, verify applicable attacks in section 10 and run section 11 in an authorized test environment using synthetic data. Record skipped controls as N/A with a reason. Leave untested controls open.
4. After launch, repeat affected checks after changes to permissions, infrastructure, dependencies or data flows. Keep credentials and real customer data out of evidence.

## 1. Design and data protection

- [ ] **D01** Draw the data flow from clients through APIs, workers, storage and external providers. Mark where identity, ownership or trust changes.
- [ ] **D02** List sensitive fields, where copies exist, who can read them and when they expire. Remove unnecessary collection. Include analytics, logs, exports and backups.
- [ ] **D03** Create a permission matrix by role, operation, resource owner and tenant. Start with access denied. Include guests, suspended accounts and service identities.
- [ ] **D04** Identify likely abuse cases such as account takeover, cross-customer access, duplicate purchases and bulk scraping. Assign a preventive control and a test to each.
- [ ] **D05** Choose applicable privacy, industry and contractual requirements. Document deletion, export and incident reporting obligations with the responsible owner.

Example permission matrix for a multi-tenant application. Adapt it to your product.

| Operation | Guest | Member | Tenant admin | Background worker |
| --- | --- | --- | --- | --- |
| View public listing | Allow | Allow | Allow | Deny |
| Edit private draft | Deny | Own only | Deny | Deny |
| Suspend member | Deny | Deny | Same tenant, lower privilege only | Deny |
| Send scheduled receipt | Deny | Deny | Deny | Assigned job only |

## 2. Frontend and browser security

- [ ] **F01** Use client validation for immediate feedback. Repeat validation and permission checks on the server. Treat hidden fields, disabled buttons, URL parameters and browser storage as user-controlled.
- [ ] **F02** Use framework escaping and safe text rendering. Sanitize permitted rich HTML with a maintained sanitizer. Restrict link schemes and avoid evaluating dynamic code.
- [ ] **F03** Keep private keys, database credentials and privileged API tokens out of bundles, public environment variables, source maps and mobile packages. Inspect the production build.
- [ ] **F04** Serve the site over HTTPS. Deploy a restrictive Content Security Policy using nonces or hashes where needed. Limit framing with frame-ancestors. Set nosniff and a suitable Referrer-Policy. Test actual response headers.
- [ ] **F05** Keep sensitive values out of URLs, analytics and error reports. Set Cache-Control to no-store for sensitive responses. Exclude private content from service worker caches and clear local account state on logout.
- [ ] **F06** Minimize third-party scripts on sensitive pages. Pin reviewed versions and use Subresource Integrity for compatible static external resources.

## 3. Mobile and desktop clients

- [ ] **C01** Use the platform keychain or keystore for necessary long-lived credentials. Exclude sensitive files from unprotected backups, crash reports and debug logs.
- [ ] **C02** Validate deep links, file imports and messages from other apps. Restrict embedded browser navigation and native bridges. Request only necessary device permissions.
- [ ] **C03** Verify server certificates and hostnames. Remove debug trust exceptions in release builds. Sign packages and verify update authenticity before installation.

## 4. Authentication, sessions and authorization

- [ ] **A01** Prefer a maintained identity provider or framework. Verify account ownership before enabling sensitive actions. Require MFA for administrators and offer phishing-resistant passkeys where supported.
- [ ] **A02** If managing passwords, allow long passphrases and password managers. Block common and compromised passwords. Use a maintained salted Argon2id implementation with a measured work factor. Never store recoverable passwords.
- [ ] **A03** Rate-limit login, registration, recovery and verification by account and source. Use consistent recovery responses. Make reset tokens random, short-lived and single-use. Store token hashes and revoke affected sessions after recovery.
- [ ] **A04** For browser sessions, use random opaque identifiers in Secure, HttpOnly cookies with an appropriate SameSite policy and narrow scope. Rotate identifiers after login and privilege changes. Enforce idle and absolute expiry and server-side logout.
- [ ] **A05** For cookie-authenticated writes, use framework CSRF protection and validate request origin as appropriate. Keep GET requests free of business state changes.
- [ ] **A06** If using JWTs, verify signatures with trusted keys and an explicit algorithm allowlist. Check issuer, audience, expiry, token type and applicable time claims. Keep access tokens short-lived. Signed claims can be readable, so omit secrets.
- [ ] **A07** If issuing refresh tokens, protect them in storage, rotate with reuse detection or use sender constraints. Define how logout, account suspension and role removal invalidate access. Test the maximum delay.
- [ ] **A08** For delegated login, use OpenID Connect authorization code flow with PKCE, exact registered redirect URLs and library-managed state and nonce checks. Keep client secrets on trusted servers.
- [ ] **A09** Enforce role-based access control (RBAC) plus ownership and tenant checks on every protected operation. Derive permissions from verified identity and trusted records. Cover exports, background jobs, downloads and real-time subscriptions.
- [ ] **A10** Require recent authentication for sensitive changes. Protect administrator enrollment, role grants and MFA recovery. Prevent self-promotion and audit both successful and denied changes.

**Session choice.** A same-origin browser app can use a server-managed session. Use access tokens when the architecture calls for them. Avoid placing long-lived bearer credentials in browser local storage.

## 5. Backend, APIs and business logic

- [ ] **B01** Define request schemas with allowed fields, types, ranges, sizes and content types. Reject unexpected privileged fields. Return only fields authorized for the caller.
- [ ] **B02** Use parameterized queries, safe process APIs and constrained file paths. Allowlist dynamic sort columns and operators. Avoid unsafe deserialization and shell interpolation.
- [ ] **B03** Restrict CORS to required origins, methods and headers. Never reflect arbitrary origins with credentials. Authenticate callers independently of CORS.
- [ ] **B04** Set per-user and per-tenant quotas, request size limits, pagination caps, timeouts and concurrency limits. Bound retries and monitor costly endpoints.
- [ ] **B05** Recalculate prices, discounts and permissions on the server. Enforce allowed workflow transitions. Use transactions, uniqueness constraints and scoped idempotency keys to handle concurrent or repeated requests.
- [ ] **B06** For server-side URL fetching, allow only required destinations and protocols. Restrict outbound network access. Validate resolved addresses and redirects to block unintended access to internal and metadata services.
- [ ] **B07** Return safe errors with request IDs. Keep stack traces and internal service details in restricted, redacted diagnostics. Fail closed when authorization cannot be evaluated.
- [ ] **B08** Verify webhook signatures over the provider-specified payload before processing. Check freshness when supported, deduplicate event IDs and reconcile payment status with the provider.

## 6. Database and object storage

- [ ] **DB01** Restrict database network access to approved services. Require encrypted connections with certificate verification. Separate development, test and production identities and data.
- [ ] **DB02** Separate runtime, migration, reporting and backup roles. Grant only required operations. Verify the runtime role cannot alter schemas or grant itself privileges.
- [ ] **DB03** Scope reads and writes to the authenticated tenant. Apply row-level policies where supported and test using the real runtime role. For direct client access, enforce database or storage policies for every operation.
- [ ] **DB04** Enforce foreign keys, unique constraints and validity checks. Review migrations for data loss, excessive locking and rollback or recovery options.
- [ ] **DB05** Encrypt disks, snapshots and backups. Consider field encryption for high-risk data. Keep key access separate from data access. Mask sensitive values in support views and use synthetic test data.
- [ ] **DB06** Keep private buckets closed to anonymous access. Check ownership before issuing short-lived signed URLs scoped to one object and action. Treat those URLs as bearer credentials.
- [ ] **DB07** Restrict upload size, file type and detected content. Generate storage names, quarantine untrusted files and scan as appropriate. Serve active content from an isolated origin or force download.
- [ ] **DB08** Automate retention and deletion for records, objects and replicas. Document backup expiry and how to reapply deletions after recovery.

## 7. Server, cloud and network

- [ ] **S01** Inventory public endpoints. Expose only required ports. Put management interfaces behind controlled access with MFA. Restrict inbound traffic and unnecessary outbound connections.
- [ ] **S02** Patch operating systems, runtimes and base images. Remove unused software, default accounts and debug endpoints. Track patch owners and deadlines.
- [ ] **S03** Run services without administrator privileges. For containers, drop unused capabilities, avoid privileged mode and host control sockets, and use read-only filesystems where feasible. Limit CPU, memory and disk.
- [ ] **S04** Automate certificate renewal and expiry alerts. Use modern TLS settings. Enable HSTS after confirming HTTPS coverage for the intended domain scope. Trust forwarded headers only from configured proxies.
- [ ] **S05** Use separate cloud identities per workload and environment. Review effective permissions and public exposure after infrastructure changes. Protect production administration with audited, time-limited access.
- [ ] **S06** Configure traffic and cost alerts, resource limits and availability protections. Test behavior when dependencies become slow or unavailable.

## 8. Secrets, encryption and tokenization

- [ ] **K01** Use a secret manager and workload identity. Prefer short-lived dynamic credentials. Separate keys by environment and purpose. Keep secrets out of repositories, build output, logs and container layers.
- [ ] **K02** Document who can read, rotate and revoke each secret. Test rotation without downtime. If exposed, revoke or rotate immediately, investigate usage and remove leaked copies.
- [ ] **K03** Use established cryptographic libraries, authenticated encryption and secure random generators. Track key versions and test recovery of encrypted backups with authorized keys.
- [ ] **K04** For payments, prefer hosted collection and provider tokens. Retain only necessary references. Restrict token redemption and avoid storing raw card details or verification codes.

## 9. Development, delivery and operations

- [ ] **O01** Protect release branches, require review for sensitive changes and restrict production deployments. Keep untrusted pull requests isolated from production secrets.
- [ ] **O02** Commit dependency lockfiles, pin build actions and review new packages. Scan code, dependencies, secrets, images and infrastructure configuration. Assign owners to findings and verify fixes.
- [ ] **O03** Build once in a controlled pipeline. Record source revision, dependency inventory and artifact digest. Verify provenance before deployment and rehearse rollback.
- [ ] **O04** Log sign-ins, permission changes, access denials, exports and configuration changes with actor, time, target, outcome and correlation ID. Exclude passwords, raw tokens, cookies and unnecessary personal data.
- [ ] **O05** Restrict log access and tampering. Set retention limits. Test alerts for privilege changes, unusual exports, repeated failures and backup failures. Assign an on-call contact.
- [ ] **O06** Set maximum acceptable data loss (RPO) and recovery time (RTO). Keep encrypted, isolated backups. Restore database and related media together in a clean environment and measure actual recovery.
- [ ] **O07** Maintain an incident plan covering containment, evidence preservation, credential revocation, recovery, notifications and follow-up. Rehearse a leaked credential scenario.

## 10. Attack prevention and verification

A **threat** is a potential source of harm. A **vulnerability** is a weakness. An **attack** is an attempt to exploit a weakness. For example, a criminal group may target customer data, a search endpoint may concatenate SQL, and a crafted search request may change the query. Phishing can also persuade someone to grant access without exploiting a software bug.

For each applicable row, record its P-number, test result and evidence in section 11. Use mocks, synthetic events and small fixtures. Avoid live malware, destructive archives and production load tests.

### Browser, API and database attacks

| ID and threat | Prevention | What to verify |
| --- | --- | --- |
| P01 SQL injection (SQLi) | Bind values using prepared statements, including raw ORM queries and reports. Map sort choices to fixed column names. Limit database privileges. | Review generated query templates and bound parameters. A name such as O'Neil matches only intended records. |
| P02 NoSQL injection | Build filters on the server. Require scalar inputs where expected and allowlist operators. | A structured object supplied for a string field fails validation before database access. |
| P03 Cross-site scripting (XSS), stored, reflected and DOM-based | Encode for the output context. Use textContent for plain text, sanitize permitted HTML, validate URL schemes and avoid dynamic script contexts. Add CSP as a second layer. | Display harmless markup in saved comments, search results and client-side previews. Plain text stays text, including in admin views. |
| P04 Cross-site request forgery (CSRF) | Use framework anti-CSRF tokens for cookie-authenticated changes, check origins and set SameSite appropriately. Protect multipart forms too. | Missing, invalid and wrong-session tokens cause no change. A valid request succeeds. |
| P05 OS command injection | Prefer a library. If a process is essential, fix the executable, disable shell interpretation, validate arguments and disallow unexpected options. | A mock process runner receives only the approved executable and argument structure. |
| P06 Server-side request forgery (SSRF) | Restrict destinations at the network and application layers. Check the actual connection address, including IPv6. Disable redirects or recheck every hop. | Mock DNS and redirects to a disallowed address. No connection reaches the blocked destination. |
| P07 Path traversal | Map file IDs to authorized objects. Confine filesystem operations to a trusted directory using safe relative opens that prevent link following and directory escape. | A temporary test directory remains unchanged outside the permitted root. |
| P08 Insecure deserialization | Parse plain data into a fixed schema. Disable automatic type selection and object reconstruction from untrusted input. Limit depth and size. | Unknown types and excessive nesting are rejected before handlers run. |
| P09 XML external entities and expansion | Disable DTDs, external entities and remote schema loading. Bound parser resources. | Parser configuration tests show no external resolver calls. |
| P10 Server-side template injection | Keep template source under developer control. Pass user content only as data. | Template-like text displays literally. |
| P11 Clickjacking and open redirects | Set CSP frame-ancestors to approved parents or none. Map return destinations to local routes. | An unapproved test origin cannot frame sensitive pages or receive login redirects. |
| P12 Spreadsheet formula injection | Write untrusted spreadsheet cells as explicit strings. For CSV, use a tested neutralization policy for supported readers. | Formula-like test labels remain text after export and reopening. |

### Account and business abuse

| ID and threat | Prevention | What to verify |
| --- | --- | --- |
| P13 Broken access control, IDOR and BOLA | Check actor, action, resource and tenant on every request. Apply the same policy to batch operations and file links. | T01–T03 pass for both individual and bulk operations. |
| P14 Brute force, password spraying and credential stuffing | Combine passkeys or MFA with account, source and service-wide throttles. Detect failures spread across many accounts. | Synthetic failed-login events trigger the configured throttle and alert without permanently locking out legitimate users. |
| P15 Session fixation, hijacking and token replay | Rotate sessions, protect cookies, revoke compromised credentials and detect refresh-token reuse where rotation is used. | Pre-login identifiers cannot access the authenticated session. Run T04. |
| P16 Phishing and recovery fraud | Prefer origin-bound passkeys. Verify sensitive recovery through independent trusted channels. Notify the original contact of changes. | A support rehearsal confirms that email alone cannot override privileged MFA. |
| P17 Mass assignment and privilege escalation | Use operation-specific editable field lists. Change roles through a separate authorized operation. | T03 passes and the audit record identifies the actor. |
| P18 Race conditions and duplicate transactions | Enforce atomic state changes, unique business identifiers and idempotency scoped to caller and operation. | T06 passes. Reusing a key with different transaction data fails. |

### ZIP bombs, archive traversal and malicious uploads

A small compressed upload can exhaust memory, disk or CPU during scanning or extraction. **Reject archives by default when the feature does not require them.** Apply these checks to automated imports and compressed document formats too.

- [ ] **P19 ZIP bombs and decompression bombs** Cap incoming bytes, actual expanded bytes per entry and across the job, entry count, nesting depth, CPU, elapsed time, memory and temporary disk. Count bytes while streaming before writing. Treat declared sizes and compression ratios as hints. Share one budget across nested archives.
- [ ] **P20 Zip Slip and overwrite attacks** Extract into a new private directory. Reject absolute paths, parent traversal, links, special files and duplicate normalized names. Prevent overwrites and enforce containment at file creation.
- [ ] **P21 Malicious files and parser compromise** Run patched scanners and parsers in a low-privilege worker with resource limits, no unnecessary network access and no production secrets. Reject unsupported or encrypted archives when inspection is required. Keep files quarantined until every check succeeds.
- [ ] **P22 Partial extraction and repeated failures** Stop on the first exceeded limit, remove temporary output, publish nothing and record the reason. Bound retries and queue concurrency. Alert on repeated rejections and unusual resource use.

**Safe boundary test.** In an isolated test worker, set a temporary total output limit of 1,024 bytes. Use ordinary small files totaling 1,023, 1,024 and 1,025 bytes. With an inclusive cap, the first two pass and the third fails. Repeat with multiple entries whose combined size exceeds the cap. Check cleanup, zero published files on failure and successful processing of the next valid job. Choose production limits from actual workload measurements.

### Infrastructure, malware and software integrity

| ID and threat | Prevention or containment | What to verify |
| --- | --- | --- |
| P23 Viruses, worms, trojans and spyware | Use endpoint protection, application allowlisting, patching, least privilege, network segmentation and outbound restrictions. | Endpoint coverage reports include managed workstations and servers. A simulated alert reaches responders. |
| P24 Ransomware | Isolate backup credentials, retain offline or immutable copies and limit write access across shared storage. | The ordinary workload identity cannot delete recovery copies. Perform T10. |
| P25 Rootkits and fileless or memory-resident attacks | Use secure boot where supported, restrict administrative scripting, monitor process activity and centralize security events. Rebuild compromised hosts from trusted images. | Review boot policy and confirm a benign administrative test event reaches monitoring. |
| P26 Cryptojacking | Limit workload resources and cloud provisioning permissions. Monitor unusual CPU, GPU, network and spending trends. | A synthetic cost anomaly alerts the designated owner. |
| P27 Supply-chain tampering | Maintain a software bill of materials (SBOM), restrict package sources, protect build credentials and verify release signatures and provenance. | A test artifact lacking required provenance is refused before deployment. |
| P28 Zero-day exploitation | Reduce exposed features, isolate workloads and prepare emergency feature disablement. Monitor vendor advisories and apply fixes when available. | Rehearse disabling an affected component and restoring it after validation. Unknown flaws remain possible. |
| P29 Misconfiguration and integrity failures | Enforce secure defaults and deployment policy checks. Monitor drift, certificate expiry, public storage and debug settings. | A deliberately noncompliant local configuration fixture fails policy checks. |
| P30 Denial of service, DDoS and expensive requests | Use upstream traffic protection, bounded queues, quotas, safe regex engines, parser limits and timeouts. Protect shared capacity across tenants. | Under small test quotas, excess work is rejected promptly while another tenant remains responsive. |
| P31 Man-in-the-middle attacks | Verify TLS certificates and hostnames on clients and service connections. Prevent plaintext fallback. | A local test service with an untrusted certificate fails closed. |
| P32 Log injection and sensitive-data exposure | Use structured logs, escape control characters, redact secrets and restrict access to logs and exports. | A multiline test value stays within one event and T08 passes. |

## 10A. Secure development and enterprise systems

Apply these checks while designing features and repeat them when a trust boundary changes. Record results in section 11. Each check includes an evidence requirement.

### Threat modeling workshop

- [ ] **SD01** Draw a data flow diagram (DFD) with external actors, processes, data stores, labeled flows and trust boundaries. Include administrators, build services and third parties. Trace one sensitive operation end to end.
- [ ] **SD02** Apply STRIDE to each relevant component and boundary. Record the asset, threat, likelihood, impact, mitigation, owner, remaining risk and test. Prioritize by business impact and exposure.

Example for a customer submitting an order through an API and a queue.

| STRIDE category | What could go wrong | Control and proof |
| --- | --- | --- |
| Spoofing | A worker accepts an unknown publisher | Authenticate the producer and verify broker policy denies an unapproved identity |
| Tampering | A client changes the total | Calculate totals from authoritative prices and verify the stored amount |
| Repudiation | A refund cannot be attributed | Correlate actor, decision, order and event IDs in restricted audit records |
| Information disclosure | A receipt reaches another tenant | Scope delivery to the owner and verify cross-tenant denial |
| Denial of service | One tenant exhausts the queue | Test quotas with a small synthetic backlog and measure other tenants' progress |
| Elevation of privilege | A support account grants itself refund authority | Test denial of unauthorized role changes and review the audit event |

### Secure software development lifecycle

- [ ] **SD03** Translate each high-priority threat into a requirement and a negative test. Link design decisions, code reviews, test results and unresolved risks to the release.
- [ ] **SD04** Run static application security testing (SAST) and dependency checks on changes. Run authorized dynamic application security testing (DAST) in a controlled test environment. Review findings, record tool coverage and add regression tests for corrections.
- [ ] **SD05** For native components, prefer memory-safe implementations. Validate lengths against available bytes before allocation or copying. Check integer conversions and arithmetic overflow. Test empty, boundary and truncated inputs with memory and undefined-behavior sanitizers where supported.
- [ ] **SD06** Enable supported compiler and operating-system protections such as stack canaries, address space layout randomization and non-executable memory. Inspect the release binary and document exceptions. Review concurrent access to shared state and file operations for race conditions.
- [ ] **SD07** Apply the Heartbleed and POODLE case studies to maintenance. Inventory linked TLS libraries, patch affected builds, redeploy dependent services and verify active versions. Disable obsolete SSL and insecure fallback. Assess credential exposure and rotate affected material after containment.

### Identity, infrastructure and connected devices

- [ ] **SD08** Separate login identity from API authorization. Use ID tokens for the intended client and audience-bound access tokens for APIs. Test that an ID token, wrong-audience token and insufficient scope cannot authorize a protected action.
- [ ] **SD09** In Kubernetes, give workloads distinct service accounts and minimal RBAC permissions. Disable unused token mounts. Begin with default-deny ingress and egress where supported, then permit required DNS and service paths. Verify the network plugin enforces allowed and denied traffic.
- [ ] **SD10** For internal services, authenticate workloads and authorize each operation. Where mutual TLS is used, test certificate rotation, trust chain validation and rejection of an untrusted test identity. Certificate identity alone does not grant tenant access.
- [ ] **SD11** For mobile and IoT devices, provision unique identities, restrict MQTT publish and subscribe permissions by topic, verify signed firmware and enforce rollback policy. Demonstrate device revocation, interrupted update recovery and rejection of unauthorized subscriptions.
- [ ] **SD12** For enterprise integration, validate SOAP and event schemas, enforce authorization for OData fields and related entities, and protect message queues and dead-letter stores. Verify that an expanded relationship cannot expose hidden fields.
- [ ] **SD13** For smart contracts, document privileged operations, external calls and trusted price sources. Check authorization and state transitions before external interactions. Test reentrancy protections, arithmetic boundaries, stale data handling and conservation of balances in a local test environment.

### Lecture and implementation references

SSD materials include Threat Modeling, Secure SDLC, LowLevelSecurity_Lecture, TLS, Heartbleed_Bug, POODLE, lectures 6–7 and 9–10, cloud-native platforms and smart contracts. EAD materials include OData, enterprise integration and IoT. The checks above adapt those topics for project reviews.

- [OWASP threat modeling](https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html)
- [Kubernetes network policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/)
- [Microsoft OData security guidance](https://learn.microsoft.com/en-us/odata/webapi/odata-security)

## Host hardening and administrative access

- [ ] **HOST01** Inventory management paths and recovery access. For self-managed SSH, verify named administrator accounts, key access and privilege elevation before disabling direct root and password login. Validate configuration with sshd -t where supported. Keep the original session open until a second authorized login succeeds.
- [ ] **HOST02** Default to denied inbound traffic. Document the source, destination, port, protocol and owner of each exception. Restrict administration to approved networks or a managed gateway. Verify IPv4 and IPv6 rules, including ports published by containers.
- [ ] **HOST03** Monitor repeated sign-in failures. If using Fail2ban or CrowdSec, test expiry and recovery with synthetic logs. Verify trusted proxy settings and avoid blocking a shared gateway because of one user.
- [ ] **HOST04** Assign separate service identities, protect configuration and grant write access only to required paths. Verify a compromised worker identity cannot modify application binaries or delete backups.

[Ubuntu OpenSSH administration](https://documentation.ubuntu.com/server/how-to/security/openssh-server/)

## 11. Release verification

Run these checks with test accounts and synthetic records. Verify both the response and the resulting stored state. Capture redacted evidence linked to the release.

| Test | Action | Expected result |
| --- | --- | --- |
| T01 | Request a protected operation while signed out and again as an ordinary member without permission | Both requests fail without disclosure or mutation |
| T02 | Use two members in the same tenant and a third in another tenant. Attempt to read, edit and export a private record belonging to someone else | Only the authorized owner succeeds |
| T03 | Submit a profile edit containing an unauthorized role or tenant field | Privilege and membership remain unchanged |
| T04 | Reuse a logged-out session and a consumed reset link. Remove an admin role during an active session | Session and reset link fail. Removed privileges expire within the documented limit |
| T05 | Render a synthetic text value containing HTML markup. Submit a cookie-authenticated write without required CSRF proof | Markup stays inert and the write fails |
| T06 | Retry a checkout concurrently and replay a signed test webhook | One charge and one business effect per intended operation |
| T07 | Request a private file anonymously and with an expired link. Upload a file whose contents conflict with its extension | Access fails and the invalid file remains unavailable |
| T08 | Inspect production-like bundles, network responses, logs and telemetry using a fake secret marker | No marker appears outside its authorized destination |
| T09 | Review exposed ports, TLS, effective database permissions and deployment identity | Only approved services and actions are accessible |
| T10 | Restore a backup, open sample media and trigger a test alert | Data and media match, recovery meets targets and the responder receives the alert |

### Evidence and exceptions

| Control or test | Status | Evidence or N/A reason | Owner | Review date |
| --- | --- | --- | --- | --- |
| A09 / T02 | Open | Add automated test run and commit | | |
| O06 / T10 | Open | Add restore log and measured RPO/RTO | | |

**Suggested release rule.** Hold release for unresolved account bypasses, cross-tenant exposure, leaked active secrets, unauthorized writes or failed recovery of critical data. For other accepted risks, record impact, compensating measures, approver, fix deadline and expiry. Recheck expired exceptions.

**Review cadence.** Review changed controls on each pull request, run applicable release tests before deployment, and schedule periodic access reviews and restore drills based on risk. Add platform-specific checks for specialized systems such as medical devices, embedded firmware or financial infrastructure.

## References

- OWASP prevention guides for [SQL injection](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html), [XSS](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html), [CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) and [file uploads](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).

- [OWASP Application Security Verification Standard](https://owasp.org/www-project-application-security-verification-standard/) for detailed web application requirements.
- [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/) for implementation guidance, including [REST APIs](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html), [databases](https://cheatsheetseries.owasp.org/cheatsheets/Database_Security_Cheat_Sheet.html) and [containers](https://cheatsheetseries.owasp.org/cheatsheets/Docker_Security_Cheat_Sheet.html).
- [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html) for authentication and authenticator management.
- [OWASP Mobile Application Security Verification Standard](https://mas.owasp.org/MASVS/) for mobile-specific review.

The IDs in this template are local references. Completing the checklist alone does not establish compliance or certify a system as secure.

