# Common and breached password list: provenance

Owner decision D4 (M2): refuse passwords that appear in a list of common and breached passwords, offline,
without sending anything to a third-party service. Used by `src/lib/security/password-policy.ts` at
registration, password reset and password change (ADR-013).

## Source

| Item           | Value                                                                                                       |
| -------------- | ----------------------------------------------------------------------------------------------------------- |
| Repository     | SecLists, `https://github.com/danielmiessler/SecLists`                                                      |
| Pinned commit  | `3b393777c83b410f997f1d8033b66a96716566e9` (2026-12-20)                                                     |
| File           | `Passwords/Common-Credentials/100k-most-used-passwords-NCSC.txt` (99,840 lines, 835,538 bytes)              |
| Origin         | The UK National Cyber Security Centre's list of the 100,000 most common passwords in Have I Been Pwned data |
| Source SHA-256 | `c2e5696882c603b76bb67a47ee970897e5a76fc4c3f5547abe3d0ca340c576e0`                                          |

## Licensing

- SecLists is distributed under the MIT licence (repository `LICENSE`, SPDX `MIT`, checked through the
  GitHub licence API on 2026-12-20).
- The underlying list was published by the NCSC. UK government publications are normally released under
  the Open Government Licence v3.0, which permits reuse with attribution. **The owner should confirm the
  licence of the NCSC list before the pilot** (decision D4 asked for documented licensing; this is the
  best available record, not legal advice).
- Attribution: "Contains public sector information published by the National Cyber Security Centre",
  via SecLists (Daniel Miessler, Jason Haddix and contributors).
- Only passwords are stored: the file contains no email addresses, account names or other personal data.

## Derivation

`scripts/update-password-list.mjs` turns the source into `common-10plus.txt`:

1. Decode `$hex[...]` entries (breach-list encoding for unusual characters) to text.
2. Lower-case every entry; the check compares lower-cased input, so case changes do not evade it.
3. Keep entries of 10–128 characters. Shorter passwords are already refused by the length rule, so they add
   nothing.
4. Remove duplicates and sort by code point.

Derived file SHA-256: `c15854a34d89a69f1e3971e427c1f520538d88b9656f0e7c16be01fbae1ffe02`

Entries: 9125

`.gitattributes` stores the file byte-exact (`-text`), so the checksum holds on every operating system.
`tests/unit` (`password-policy.test.ts`) fails if the file and this record disagree.

## Update procedure

Review at least every six months, or when SecLists publishes a newer list.

1. Choose a SecLists commit and download the source file at that commit. Record its SHA-256 after reviewing
   the upstream change.
2. Run `node scripts/update-password-list.mjs <commit-sha> <source-sha256>`. The script refuses to write
   anything if the download does not match the checksum.
3. Update this file: commit, date, source checksum, derived checksum and entry count.
4. Run `node scripts/update-password-list.mjs --verify` and `npm test`, then commit the list, this file and
   any test changes together.

Existing passwords are not re-checked when the list changes: the check applies the next time a password is
set.
