# 09 - Testing and quality assurance

Build a risk-based test plan from acceptance criteria. For every release, record the build, environment, fixtures, supported platforms, owner and unresolved risks.

Use the IDs in review notes. Check an item after verification. Record N/A with a reason for anything outside the project scope.

## Plan the suite

- [ ] **QA01** Map each requirement to a positive case, boundary case and failure case. Include denied roles, ownership boundaries and persistence after reload where applicable.
- [ ] **QA02** Use fast unit tests for calculations and state transitions, integration tests for real storage and service boundaries, contract tests for consumers and focused end-to-end tests for critical journeys.
- [ ] **QA03** Choose coverage goals by risk. Track branch coverage and changed-code coverage. Review uncovered high-impact paths even when a numerical goal passes.
- [ ] **QA04** Use Arrange, Act, Assert. Give tests behavioral names, isolated fixtures, controlled clocks and repeatable random seeds. Avoid order dependency and fixed sleeps.
- [ ] **QA05** Mock external payment, email and third-party boundaries in routine runs. Verify contracts against sandboxes separately. Test migrations and constraints on a compatible database engine.

## Release pipeline

- [ ] **QA06** On each pull request, run formatting, static checks, unit tests, impacted integrations and contract checks. Publish failed assertions with redacted evidence.
- [ ] **QA07** Before release, run critical workflows on supported devices, API authorization checks, accessibility review, migration rehearsal and performance regression checks.
- [ ] **QA08** Include recovery tests for interrupted writes, offline transitions, provider failures and restart during a job. Verify durable outcomes and side effects.
- [ ] **QA09** Treat flaky results as defects. Record the initial failure, assign an owner and expiry for quarantine, and preserve alternative coverage. A retry alone cannot establish reliability.

## Worked test matrix

| ID | Scenario | Expected outcome | Evidence |
| --- | --- | --- | --- |
| ORD-01 | Owner submits a valid order | One order persists after reload | Pending |
| ORD-02 | Another tenant requests it | No private fields returned | Pending |
| ORD-03 | Response lost after commit | Retry returns the same order | Pending |
| ORD-04 | Two customers request the final item | Inventory remains valid and one purchase wins | Pending |
| ORD-05 | Screen reader user corrects quantity | Error is announced and focus is recoverable | Pending |

## Defects and sign-off

- [ ] **QA10** Record severity, affected version, prerequisites, reproduction steps, actual and expected results, evidence and owner. Retest the fix and add a regression case.
- [ ] **QA11** Report pass, fail, blocked, skipped and unverified separately. Include the denominator for pass rates. Block release for unresolved critical failures or missing evidence on essential journeys.
- [ ] **QA12** After deployment, run safe smoke tests and review error and latency signals. Record rollback criteria and the release decision owner.

## Example CI policy

A team might start with 80% changed-line coverage and require explicit review of all untested payment branches. Adjust the threshold to the project. A high percentage cannot prove the assertions are meaningful.

## Operational acceptance tests

- [ ] **QA13** Rehearse a failed worker, a missed scheduled job and a temporary dependency outage in staging. Record detection time, recovery time and whether an operator was alerted. Confirm no duplicate jobs or data loss.
- [ ] **QA14** Repeat the release smoke test after rollback. Verify compatible data reads, queued jobs, health probes and the last successful backup. Attach evidence for any scenario that required manual intervention.

## Review record

| ID | Status | Evidence or exception | Owner | Review date |
| --- | --- | --- | --- | --- |
| QA01 | Pending | | | |

