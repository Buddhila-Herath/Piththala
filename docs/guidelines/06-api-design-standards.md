# 06 - API design standards

Use the REST and JSON examples as defaults for a new HTTP service. Preserve established contracts in existing services. Define the consumer, owner, authentication and compatibility policy before implementation.

Use the IDs in review notes. Check an item after verification. Record N/A with a reason for anything outside the project scope.

## Contract and resources

- [ ] **API01** Publish a machine-readable contract such as OpenAPI. Specify types, required and nullable fields, constraints, examples, permissions, status codes and error schemas.
- [ ] **API02** Use predictable resource paths such as /api/v1/orders and /api/v1/payment-methods. Pick one JSON naming style. Document time zones, currency units, identifier types and null versus omission.
- [ ] **API03** Keep GET safe, POST for creation or processing, PUT for replacement and PATCH for documented partial changes. Make repeated DELETE requests converge on the same state. Use a new major version for incompatible changes under a URL versioning policy.
- [ ] **API04** Bound list sizes. Allowlist filters, fields and sort options. Use stable ordering with a unique tie-breaker. Recheck access for every page, nested relationship and export.
- [ ] **API05** Authenticate callers and authorize actions, objects and fields on the server. Reject unapproved writable properties and return only authorized response fields.

## Responses and resilience

- [ ] **API06** Use 201 and Location for a newly created resource, 202 with a status link for accepted work, 200 for a returned representation and 204 for success without a body.
- [ ] **API07** Distinguish malformed requests (400), missing or invalid authentication (401), forbidden actions (403), missing resources (404), state conflicts (409), failed preconditions (412), semantic validation (422) and throttling (429).
- [ ] **API08** Scope idempotency keys to caller and operation. Persist the outcome atomically, define retention and reject reuse with a different payload. Use ETag and If-Match where concurrent edits risk lost updates.
- [ ] **API09** Document quotas, timeouts, retry rules, cache scope and correlation IDs. Announce deprecations with a migration guide, usage tracking and sunset date.

## Example list contract

```http
GET /api/v1/orders?limit=2 HTTP/1.1
Accept: application/json
```
```json
{"data":[{"id":"o_12","status":"paid"},{"id":"o_11","status":"pending"}],"meta":{"nextCursor":"c_10"}}
```
The cursor is opaque. Return null at the end. Keep the response envelope consistent across comparable endpoints. Use application/problem+json for errors as described in 07-error-handling.md.

## Contract verification

- [ ] **API10** Check examples against the schema and compare contracts for breaking changes. Run old-client tests against the new server.
- [ ] **API11** Test empty pages, duplicate submissions, wrong owners, stale versions, expired credentials and unexpected fields. Confirm denied writes have no side effects.
- [ ] **API12** For GraphQL, bound query depth and cost and authorize resolvers. For events or RPC, version messages compatibly and test older consumers against new producers.

## References

[HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110) and [Problem Details](https://www.rfc-editor.org/rfc/rfc9457)

## Consumer compatibility exercise

- [ ] **API13** Generate or validate a client from the published schema. Confirm optional fields can be absent and unknown response fields do not break existing consumers. Keep writable request fields explicitly allowlisted.
- [ ] **API14** Exercise a timeout after a successful write. Reuse the original idempotency key with the same request and verify one stored result. Change the payload and verify a conflict without another write.

## Review record

| ID | Status | Evidence or exception | Owner | Review date |
| --- | --- | --- | --- | --- |
| API01 | Pending | | | |

