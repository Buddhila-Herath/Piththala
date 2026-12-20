# 01 - Coding standards

Use this guide when writing or reviewing a change. Follow the repository's existing conventions first. Agree on one formatter, linter and type-checking policy per language.

Use the IDs in review notes. Check an item after verification. Record N/A with a reason for anything outside the project scope.

## Design and readability

- [ ] **CODE01** Name functions for outcomes, such as calculateOrderTotal. Use is, has or can for predicates. Include units in ambiguous quantities such as timeoutMs.
- [ ] **CODE02** Give each module one reason to change. Apply SOLID when it clarifies responsibilities. Keep simple code simple (KISS), extract repeated business knowledge (DRY) and defer speculative abstractions (YAGNI).
- [ ] **CODE03** Keep the normal execution path clear. Use early returns for invalid input. Treat a function over 40 lines as a review cue, especially when it mixes validation, business rules and storage.
- [ ] **CODE04** Prefer immutable inputs and explicit return values. Represent missing, zero and empty values deliberately. Use exhaustive handling for closed sets of states.
- [ ] **CODE05** Use named constants for business limits. Validate configuration at startup. Keep environment-specific values and secrets outside source code.

## Boundaries and reliability

- [ ] **CODE06** Keep transport parsing in handlers, business decisions in domain functions, orchestration in services and database access in adapters. Inject clocks and external clients where tests need control.
- [ ] **CODE07** Use strict type checking where supported. Validate untrusted input at runtime. Document and narrow any type escape or lint suppression.
- [ ] **CODE08** Handle each failure where recovery is possible. Preserve internal causes, redact sensitive values and release locks, files and connections even on cancellation.
- [ ] **CODE09** Document non-obvious invariants and trade-offs. Remove obsolete code and debug output. Give deferred work an issue, owner and reason.

## Review and verification

- [ ] **CODE10** Run formatting, linting, compilation or type checks and relevant automated tests. Keep generated code separate from hand-edited source.
- [ ] **CODE11** Keep reviews focused on one behavior. Around 400 changed lines can trigger a split discussion. Review generated output separately and explain unavoidable large changes.

## Worked review

A checkout handler reads prices, applies tax, writes an order and sends mail. Extract a pure pricing function, commit the order and notification intent together, then let a worker deliver the message. Test rounding, a failed commit and a repeated delivery. A failed commit must leave neither an order nor a pending notification.

## Pull request evidence

Record the behavior changed, affected interfaces, compatible versions, tests run, risks and rollback approach. Ask a reviewer to trace one success and one failure path.

## SOLID review using a notification service

- [ ] **CODE12** Single responsibility and open/closed design. Keep message selection separate from transport. Adding an SMS adapter should leave the order workflow unchanged when its delivery contract stays the same.
- [ ] **CODE13** Liskov substitution. Run the same contract tests for every adapter, including rejected recipients and timeouts. A queued message must never be reported as delivered.
- [ ] **CODE14** Interface segregation and dependency inversion. Give checkout a small send interface. Keep provider administration and credentials in the adapter. Prove the checkout test runs with an in-memory sender.

## Review record

| ID | Status | Evidence or exception | Owner | Review date |
| --- | --- | --- | --- | --- |
| CODE01 | Pending | | | |

