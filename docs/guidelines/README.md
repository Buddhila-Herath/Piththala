# Software engineering standards

11 guides with 325 checklist items. Use this folder as docs/standards in a repository. Keep a project's existing root README and link to this index.

## Start here

1. Identify the user journeys, data sensitivity, roles, dependencies and supported devices.
2. Review 01, 02, 03, 04, 07 and 09 for every project. Add the remaining guides where their subject applies.
3. Select relevant checks for each change. Record exclusions with reasons. Treat example thresholds as project decisions unless a referenced standard explicitly requires them.
4. Run the checks and link evidence for the release commit. Leave blocked or untested items open. Review unresolved risks before deployment.

| Guide | Checks | Use for |
| --- | ---: | --- |
| [01-coding-standards.md](01-coding-standards.md) | 14 | Code changes and reviews |
| [02-project-folder-structure.md](02-project-folder-structure.md) | 10 | Repository setup and refactoring |
| [03-security-mechanism.md](03-security-mechanism.md) | 78 | Threat modeling and deployment |
| [04-performance-optimization.md](04-performance-optimization.md) | 97 | Benchmarks and recovery |
| [05-database-standards.md](05-database-standards.md) | 24 | Schemas, migrations and backups |
| [06-api-design-standards.md](06-api-design-standards.md) | 14 | Service contracts |
| [07-error-handling.md](07-error-handling.md) | 13 | Failure handling and diagnostics |
| [08-form-validation.md](08-form-validation.md) | 15 | Data entry and uploads |
| [09-testing-quality-assurance.md](09-testing-quality-assurance.md) | 14 | Test planning and release checks |
| [10-seo-optimization.md](10-seo-optimization.md) | 15 | Public searchable content |
| [11-ui-ux-standards.md](11-ui-ux-standards.md) | 31 | Interface design and accessibility |

## Evidence template

Use the guide number with each control ID because IDs can repeat across guides. Copy the table into your project review. Count a check as passed only with supporting evidence.

| Requirement | Guide / ID | Status | Evidence or reason | Owner | Next review |
| --- | --- | --- | --- | --- | --- |
| Prevent duplicate orders | 06 / API14 | Pending | Retry after a simulated lost response | | |
| Verify backup recovery | 05 / DBM14 | Pending | Attach isolated restore results | | |

## Instructions for a coding assistant

Read this index and the applicable guides before editing. Follow project requirements and existing conventions. Identify conflicts and assumptions. Implement the requested scope, run relevant tests, and report changed files, guide IDs, evidence, blockers and remaining configuration. Do not claim a test passed unless it ran successfully.

