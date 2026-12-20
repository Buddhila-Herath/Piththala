# 07 - Error handling and recovery

Define a failure policy at each boundary. Give users a safe next action and operators enough context to diagnose the cause.

Use the IDs in review notes. Check an item after verification. Record N/A with a reason for anything outside the project scope.

## Failure decision table

| Failure | User experience | System action |
| --- | --- | --- |
| Invalid input | Identify the field and correction | Preserve valid input and reject the write |
| Lost permission | Explain access is unavailable | Stop work, clear restricted data and audit the denial |
| Stale edit | Offer refresh or comparison | Reject overwrite and preserve the draft |
| Rate limit | Show when retry is available | Respect Retry-After where supplied |
| Unknown payment outcome | Show pending status and reference | Reconcile before another charge |
| Dependency unavailable | Show a safe fallback or retry option | Limit retries and isolate the dependency |
| Unexpected defect | Give a support reference | Record a redacted diagnostic and alert by impact |

## Implementation

- [ ] **ERR01** Use stable machine codes and typed errors. Map internal exceptions at the transport boundary. Preserve the original cause internally without exposing stack traces, SQL, paths or provider messages.
- [ ] **ERR02** Keep client behavior independent of translated text. Localize titles and guidance. Announce errors accessibly and provide an alternative when retrying cannot help.
- [ ] **ERR03** Handle cancellation separately. Close resources in guaranteed cleanup paths. Roll back incomplete local transactions and explicitly reconcile partial external work.
- [ ] **ERR04** Retry only transient failures when the operation is safe to repeat. Bound attempts by an overall deadline, use exponential backoff with jitter and avoid retries at every layer.
- [ ] **ERR05** Route repeatedly failing jobs to a restricted dead-letter store with an owner, replay criteria and deduplication. Alert on growing age or repeated failures.
- [ ] **ERR06** Log once at the appropriate boundary with timestamp, trace ID, operation, outcome, duration and release. Redact credentials and personal data. Measure error ratios by operation and cause.

## Example HTTP problem

Return HTTP 422 with Content-Type application/problem+json. The code, errors and traceId fields are application extensions.
```json
{
  "type": "https://example.org/problems/invalid-order",
  "title": "Review the order quantity",
  "status": 422,
  "code": "INVALID_QUANTITY",
  "errors": [{"field": "quantity", "code": "MIN_VALUE", "minimum": 1}],
  "traceId": "demo-4f3"
}
```

## Verification

- [ ] **ERR07** Simulate timeout before submission, timeout after commit, offline mode and user cancellation. Verify no duplicate effect and no lost draft.
- [ ] **ERR08** Check an unavailable logger, malformed upstream response and exhausted retry limit. Confirm the original failure remains diagnosable and the interface leaves its loading state.
- [ ] **ERR09** Verify that a support reference connects the user-visible error to a redacted record. Test every supported locale.

## Reference

[RFC 9457 Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457)

## Central handling, diagnostics and shutdown

- [ ] **ERR10** Map synchronous and asynchronous failures at the request or worker boundary. Generate a trusted request identifier and propagate context through queues and dependencies. Validate any incoming identifiers before logging.
- [ ] **ERR11** Use structured logs with an explicit field allowlist. Test redaction with synthetic tokens. Configure rotation, retention, restricted access and disk alerts. Verify that rotated events remain searchable.
- [ ] **ERR12** Define circuit breaker states and recovery probes for unreliable providers. Verify a fallback is safe and visible to the user. Track timeout, retry and rejected-call counts separately.
- [ ] **ERR13** On shutdown, stop accepting work, drain requests within a deadline, release leases safely and close resources. Rehearse interruption during a write and verify that retries preserve the intended result.

Example redacted log event

```json
{"time":"2026-01-01T10:00:00Z","level":"warn","requestId":"sample-42","operation":"order.submit","code":"PROVIDER_TIMEOUT","durationMs":2500}
```

## Review record

| ID | Status | Evidence or exception | Owner | Review date |
| --- | --- | --- | --- | --- |
| ERR01 | Pending | | | |

