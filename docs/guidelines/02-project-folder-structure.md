# 02 - Project folder structure

Start with a single application when it can be built and released together. Introduce separate applications only when there are independent build, deployment or ownership boundaries.

Use the IDs in review notes. Check an item after verification. Record N/A with a reason for anything outside the project scope.

## Example repository

```text
project/
  README.md
  .env.example
  docs/
    decisions/
    contracts/
  src/
    features/
      orders/
        domain/
        application/
        adapters/
        ui/
        tests/
    shared/
    bootstrap/
  db/
    migrations/
    seeds/
  tests/
    integration/
    e2e/
    fixtures/
  scripts/
  infra/
```
Keep framework-required routing and asset directories in their expected locations. Omit unused folders. For a monorepo, move deployable units into apps/web, apps/api and apps/worker and put independently reusable modules in packages.

## Placement and dependencies

- [ ] **FS01** Group related behavior by feature. Keep its validation, tests and feature-specific UI nearby. Expose a small public entry point for other features.
- [ ] **FS02** Keep domain logic independent of frameworks and databases. Application services depend on domain rules and interfaces. Adapters implement interfaces. Bootstrap connects concrete dependencies.
- [ ] **FS03** Keep shared code limited to stable concepts with real consumers. Prefer a named module such as money over a catch-all utilities folder.
- [ ] **FS04** Keep server-only code outside browser dependency graphs. Put only intentionally public assets in the public directory. Store uploads outside tracked source.
- [ ] **FS05** Commit migrations, sanitized configuration examples and reproducible development fixtures. Exclude secrets, local databases, logs, caches, build output and personal editor settings.

## Maintenance checks

- [ ] **FS06** Document install, build, test, migration and start commands from a clean checkout. List required runtime versions and configuration keys without credentials.
- [ ] **FS07** Check for cyclic imports, forbidden cross-feature imports and server modules in client bundles. Automate boundaries when supported.
- [ ] **FS08** Move files in reviewable steps. Update aliases, case-sensitive paths, imports, CI paths, container build contexts and documentation together.

## Placement exercise

A refund request belongs to the orders feature. The eligibility rule lives in domain, the use case in application, the payment client in adapters and the refund button in UI. Place the end-to-end payment sandbox scenario under tests/e2e. Verify the domain test can run without a network or browser.

## Full-stack layout for independently deployed clients and services

| Location | Responsibility |
| --- | --- |
| frontend/src/pages and layouts | Route composition and shared page shells |
| frontend/src/features | Feature views, state, hooks and interaction tests |
| frontend/src/components and assets | Reusable controls and public assets |
| frontend/src/services | Typed API clients and transport mapping |
| backend/src/routes and controllers | Route versions and HTTP adaptation |
| backend/src/middleware | Authentication, request limits, validation and error mapping |
| backend/src/services and repositories | Business use cases and persistence adapters |
| backend/src/config and workers | Validated settings and background processing |
| packages/contracts | Public schemas and generated types shared across builds |
| docs/standards and infra | Engineering guidance and deployment definitions |

- [ ] **FS09** Choose a feature-first or layered layout for each application. Document where a new route, business rule and migration belong. Avoid maintaining duplicate implementations under both layouts.
- [ ] **FS10** Build each deployable independently from a clean checkout. Confirm shared contracts do not import server configuration or expose private fields.

## Review record

| ID | Status | Evidence or exception | Owner | Review date |
| --- | --- | --- | --- | --- |
| FS01 | Pending | | | |

