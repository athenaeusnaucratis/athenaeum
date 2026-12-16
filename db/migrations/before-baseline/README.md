These three migrations ran on production on 2026-12-13 (UTC), before
`../20261212120000_baseline.sql` was read from the live catalogue, so the
baseline already contains what they did: the private `books` columns and their
grants, the `publisher_redirects` table and its first 82 rows.

They are kept for the record, outside the main folder, because replaying them
after the baseline would undo later changes: `private_fields_and_grants`
re-grants the `books` columns without `credits`, and (per the 2026-12-15
audit, n-code:192) `publisher_redirects` fails on a policy the baseline
already created.

| File | Version in Supabase's migration history |
|---|---|
| `private_fields_and_grants.sql` | 20261213033853 |
| `publisher_redirects.sql` | 20261213040022 |
| `publisher_redirects_seed.sql` | 20261213040102 |
