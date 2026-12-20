# 08 - Form validation and submission

Use one documented field contract across UI, API and persistence. The server makes the final decision. Browser feedback helps users correct mistakes early.

Use the IDs in review notes. Check an item after verification. Record N/A with a reason for anything outside the project scope.

## Field contract

- [ ] **FORM01** Specify type, requiredness, allowed values, length units, normalization, cross-field rules and error codes. Distinguish omitted, null, empty and zero values.
- [ ] **FORM02** Use visible labels, required indicators, helpful examples and appropriate input types, input modes and autocomplete tokens. Allow password manager autofill and paste.
- [ ] **FORM03** Support Unicode names, combining characters and local address formats. Preserve meaningful punctuation. Avoid changing passwords or opaque identifiers through trimming or case conversion.
- [ ] **FORM04** Parse dates, amounts and phone numbers with explicit locale and region assumptions. Distinguish calendar dates from instants. Store telephone numbers as identifiers rather than arithmetic values.
- [ ] **FORM05** Check format before business rules. Validate ownership, availability, prices and permitted state changes again at commit. Enforce uniqueness in storage even if an availability check passed.

## Interaction and submission

- [ ] **FORM06** Validate at a useful moment such as blur or submission. Avoid interrupting typing or input method composition. Debounce remote checks and ignore obsolete responses.
- [ ] **FORM07** Associate inline messages with controls using aria-describedby and set aria-invalid on invalid fields. For long forms, focus an error summary with links to affected controls.
- [ ] **FORM08** Preserve non-sensitive input after failure. Explain whether a draft is saved. Prevent accidental repeated submission and enforce server-side idempotency where duplicate effects matter.
- [ ] **FORM09** Apply request size limits, allowed field lists and safe file inspection. Use parameter binding and context-aware output encoding separately from field validation.

## Example order rule matrix

| Input | Rule | Cases and expected behavior |
| --- | --- | --- |
| Quantity | Integer 1–20 | 0, 21 and 1.5 fail. 1 and 20 pass if stock permits. |
| Delivery date | Allowed local business day | Compare both sides of midnight in the fulfillment zone |
| Address | Required for delivery | Pick-up succeeds without it. Delivery identifies the missing field. |
| Coupon | Eligible for this order | Expiry during checkout triggers a revised total and renewed confirmation |

## Acceptance tests

- [ ] **FORM10** Submit directly to the API without client checks. Confirm invalid data causes no mutation. Test unexpected fields and concurrent submissions.
- [ ] **FORM11** Test keyboard-only correction, screen reader announcements, mobile keyboards, autofill and translated errors. Include Sinhala and Tamil input where supported.
- [ ] **FORM12** Simulate network loss and retry. Verify one intended submission and clear recovery instructions.

## References

[OWASP input validation](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html) and [W3C form notifications](https://www.w3.org/WAI/tutorials/forms/notifications/)

## Shared schemas and upload controls

- [ ] **FORM13** Share portable constraints or generate them from the same contract. Keep privileged rules server-side. Run matching client and API fixtures for omitted fields, unknown keys, oversized Unicode values and invalid types.
- [ ] **FORM14** For uploads, cap file count, request bytes, decoded dimensions and expanded bytes. Compare the allowed extension, declared media type, detected signature and parser result. Reject mismatches and unsupported files.
- [ ] **FORM15** Generate storage keys on the server, quarantine pending files and authorize retrieval. Confirm rejection removes partial data and never publishes an unverified file. Test with small, harmless fixtures and lowered limits.

[OWASP file upload guidance](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)

## Review record

| ID | Status | Evidence or exception | Owner | Review date |
| --- | --- | --- | --- | --- |
| FORM01 | Pending | | | |

