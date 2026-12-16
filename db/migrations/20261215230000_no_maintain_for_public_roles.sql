-- The public roles lose MAINTAIN, and new objects in public stop granting them anything.
--   anon          = the site's public key
--   authenticated = any signed-in session
-- MAINTAIN (Postgres 17) lets a role run VACUUM, ANALYZE, CLUSTER, REINDEX,
-- REFRESH MATERIALIZED VIEW and LOCK TABLE on a table. The site needs none of
-- these from those roles. On production, 15 of 16 public tables granted it
-- (audit 2026-12-15, n-sec:72-78), through postgres's default privileges.
-- Reads are unchanged: the table and column SELECT grants from the baseline stay.
-- From now on a new table, sequence or function in public gives anon and
-- authenticated nothing until its migration grants it (as publisher_redirects
-- and the book_credits column grant already do).
-- Not covered:
--   * supabase_admin's own defaults in public. postgres cannot change them, and
--     they apply only to objects supabase_admin creates.
--   * PUBLIC's built-in EXECUTE on new functions. It is a global default, and
--     removing it would also hit functions of extensions enabled later. Each
--     function's migration revokes it (book_link_functions, save_price).
-- Cases: db/tests/anon_grants.test.sql

revoke maintain on all tables in schema public from anon, authenticated;

alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
