# 05 - Database standards

Check each item after verification. Record evidence against its original ID. Mark an item N/A only with a reason.

## Schema design and integrity

Design from business invariants, access patterns and expected growth. See the operations section below for migrations, backups and recovery.

### Model the domain

- [ ] **DD01** List entities, owners, identifiers, lifecycle states, cardinalities and deletion rules. Draw an ER diagram and review each relationship with someone who knows the workflow.
- [ ] **DD02** Choose storage by access pattern, atomicity, consistency and retention. Normalize relational data to remove update anomalies. Document how any duplicated values are refreshed or preserved as history.
- [ ] **DD03** Adopt one naming style. Plural snake_case tables and singular column names are a reasonable default. Choose identity integers or UUIDs based on distribution and integration needs. An opaque ID still needs authorization.
- [ ] **DD04** Use explicit nullability, valid ranges, unique keys, foreign keys and intentional delete behavior. Distinguish an unknown value from an empty value or zero.
- [ ] **DD05** Use exact decimal or integer minor units with currency and explicit rounding. Store instants consistently in UTC. Preserve the original time zone for recurring local appointments.
- [ ] **DD06** Document created_at, updated_at, actor references and audit history where relevant. Define retention, anonymization and whether soft deletion changes uniqueness.

### Access and integrity

- [ ] **DD07** Define transaction boundaries for writes that must succeed together. Test simultaneous updates, duplicate submissions and stale versions.
- [ ] **DD08** Enforce tenant boundaries in references as well as queries. Include tenant scope in uniqueness constraints when identifiers repeat across tenants.
- [ ] **DD09** Design indexes from frequent filters, joins and sort order. Check foreign key lookup costs, write overhead and representative query plans.
- [ ] **DD10** For document stores, bound embedded arrays, version schemas and choose partition keys that avoid hot partitions. Define consistency for cross-document writes.

### Worked relational model

A tenant owns orders and products. Each order contains lines with the price agreed at purchase. The following PostgreSQL example assumes both parent tables have unique keys on (tenant_id, id).
```sql
CREATE TABLE order_items (
  tenant_id bigint NOT NULL,
  order_id bigint NOT NULL,
  line_no integer NOT NULL CHECK (line_no > 0),
  product_id bigint NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(14, 2) NOT NULL CHECK (unit_price >= 0),
  PRIMARY KEY (tenant_id, order_id, line_no),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id),
  FOREIGN KEY (tenant_id, product_id) REFERENCES products (tenant_id, id)
);
```
This example assumes one two-decimal currency per order. Changing the product catalog price must preserve historical totals. Verify that duplicate line numbers, negative quantities and cross-tenant product references fail.

### Design review record

For each entity record its purpose, key, owner, sensitive fields, retention, invariants, expected row count, most frequent query and source of truth.

## Operations, migrations and recovery

Use this runbook for schema changes, daily operations and recovery drills. Record the engine, owner, environment, maintenance window, recovery point objective (RPO) and recovery time objective (RTO).

### Safe changes

- [ ] **DBM01** Version every schema change in source control. Keep applied migrations immutable. Verify a fresh install and an upgrade from the oldest supported schema.
- [ ] **DBM02** Estimate lock duration, storage growth and transaction log volume with production-scale synthetic data. Set stop conditions and an owner for rollback.
- [ ] **DBM03** Expand first with compatible structures. Deploy compatible readers and writers, backfill in bounded resumable batches, reconcile results and only then switch reads.
- [ ] **DBM04** Delay removal until older clients, jobs and rollback versions no longer depend on the old schema. Use a verified forward repair or recovery plan for irreversible changes.

### Runtime operations

- [ ] **DBM05** Separate runtime, migration, reporting and backup identities. Restrict network access, rotate credentials and audit privileged changes.
- [ ] **DBM06** Budget connections across instances, worker processes and deployment overlap. Reserve recovery capacity. Track acquisition wait, idle transactions and exhaustion.
- [ ] **DBM07** Bind query parameters and select required columns. Investigate N+1 calls, lock waits, deadlocks, slow plans, replica lag and storage growth. Review statistics and engine-specific maintenance.
- [ ] **DBM08** Route freshness-sensitive reads to an appropriate source. Test behavior during lag or failover. Prevent multiple writable primaries during recovery.

### Backup and restore drill

- [ ] **DBM09** Choose snapshot frequency and transaction-log retention from the RPO. A daily snapshot alone can lose almost a day of writes. Include media, configuration and key recovery procedures.
- [ ] **DBM10** Keep encrypted copies in a separate failure domain with restricted deletion. Alert on missed backups and verify integrity. Track the last successful restore.
- [ ] **DBM11** Restore into an isolated environment with outbound integrations disabled. Verify schema version, row counts, representative relationships, media references and application reads.
- [ ] **DBM12** Measure the gap between the incident and latest recovered commit against RPO. Measure time from interruption to verified service availability against RTO. Reapply required deletions before reopening access.

### Worked migration

To rename display_name to public_name, add the new column, deploy writers that maintain both, backfill missing values while protecting newer writes and compare results. Switch reads behind a flag. Keep the old column while rollback is possible. Stop on unexpected discrepancies or lock pressure.

### Operations log

Record backup ID, restore point, recovery duration, observed data loss, verification queries, discrepancies, owner and next drill date. A successful backup job alone cannot verify recovery.

[PostgreSQL backup and restore reference](https://www.postgresql.org/docs/current/backup.html)

## Deployment rehearsal

- [ ] **DBM13** Test a migration interrupted halfway through a batch. Restart it and reconcile row counts, constraints and duplicate side effects. Document the last safe rollback point.
- [ ] **DBM14** Alert independently on missing backup completion. Compare the newest recoverable point with the required RPO and link the latest successful restoration drill.

## Review record

| ID | Status | Evidence or exception | Owner | Review date |
| --- | --- | --- | --- | --- |
| DD01 | Pending | | | |
| DBM01 | Pending | | | |

