-- Cases for db/migrations/20261215230000_no_maintain_for_public_roles.sql:
-- what the public roles (anon = the site's public key, authenticated = any
-- signed-in session) may do in schema public.
-- Read-only on existing data. The probe cases create a table, sequence and
-- function inside a block that is then rolled back, so nothing is left behind.
-- Safe on dev and production. Returns one row per case:
--   n, grp (must pass / must fail / unsure), name, ok, detail.
-- Written before the migration: run before it, the "must fail" rows that check
-- MAINTAIN and the defaults report ok = false.

create temp table r (n int, grp text, name text, ok boolean, detail text) on commit preserve rows;

-- ── must pass: reads the site relies on are kept ──
insert into r
select 1, 'must pass', 'anon reads the 14 fully public tables', count(*) = 14, count(*) || ' of 14'
from unnest(array['authors','book_authors','book_chefs','book_classes','book_collections','book_cuisines',
  'book_images','book_source_prices','chefs','classes','collections','cuisines','publishers','value_history']) t
where has_table_privilege('anon', 'public.' || t, 'SELECT');

insert into r
select 2, 'must pass', 'anon reads publisher_redirects', has_table_privilege('anon', 'public.publisher_redirects', 'SELECT'), null;

insert into r
select 3, 'must pass', 'anon keeps its column grants on books (40 columns)', count(*) = 40, count(*) || ' columns'
from information_schema.column_privileges
where table_schema = 'public' and table_name = 'books' and grantee = 'anon' and privilege_type = 'SELECT';

insert into r
select 4, 'must pass', 'anon still cannot read private books columns (location)',
  not has_column_privilege('anon', 'public.books', 'location', 'SELECT'), null;

insert into r
select 5, 'must pass', 'authenticated reads authors', has_table_privilege('authenticated', 'public.authors', 'SELECT'), null;

insert into r
select 6, 'must pass', 'service_role keeps every privilege on all 16 tables', count(*) = 16, count(*) || ' of 16'
from pg_class c join pg_namespace s on s.oid = c.relnamespace
where s.nspname = 'public' and c.relkind = 'r'
  and has_table_privilege('service_role', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN');

insert into r
select 7, 'must pass', 'service_role still runs save_price',
  has_function_privilege('service_role', 'public.save_price(uuid, numeric, text, jsonb)', 'EXECUTE'), null;

-- ── must fail: rights the public roles should not have ──
insert into r
select 10, 'must fail', 'no public table gives anon MAINTAIN', count(*) = 0, count(*) || ' tables still do'
from pg_class c join pg_namespace s on s.oid = c.relnamespace
where s.nspname = 'public' and c.relkind = 'r' and has_table_privilege('anon', c.oid, 'MAINTAIN');

insert into r
select 11, 'must fail', 'no public table gives authenticated MAINTAIN', count(*) = 0, count(*) || ' tables still do'
from pg_class c join pg_namespace s on s.oid = c.relnamespace
where s.nspname = 'public' and c.relkind = 'r' and has_table_privilege('authenticated', c.oid, 'MAINTAIN');

insert into r
select 12, 'must fail', 'anon has no write on any public table', count(*) = 0, count(*) || ' tables'
from pg_class c join pg_namespace s on s.oid = c.relnamespace
where s.nspname = 'public' and c.relkind = 'r'
  and has_table_privilege('anon', c.oid, 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER');

insert into r
select 13, 'must fail', 'anon cannot run the four app functions', count(*) = 0, count(*) || ' runnable'
from unnest(array['public.set_book_authors(uuid, uuid[])','public.set_book_chefs(uuid, uuid[])',
  'public.merge_authors(uuid, uuid)','public.save_price(uuid, numeric, text, jsonb)']) f
where has_function_privilege('anon', f, 'EXECUTE');

insert into r
select 14, 'must fail', 'postgres''s defaults in public name neither anon nor authenticated', count(*) = 0,
  coalesce(string_agg(d.defaclobjtype::text || ':' || d.defaclacl::text, ' | '), 'none')
from pg_default_acl d join pg_namespace s on s.oid = d.defaclnamespace
where s.nspname = 'public' and d.defaclrole = 'postgres'::regrole
  and (d.defaclacl::text like '%anon=%' or d.defaclacl::text like '%authenticated=%');

-- Probes: make a new table, sequence and function as postgres, read what the
-- public roles get, then roll the block back. Plpgsql variables keep their
-- values through the rollback; the objects do not.
do $$
declare
  t_anon text; t_auth text; s_anon boolean; f_anon boolean; f_public boolean;
begin
  begin
    create table public.zz_grant_probe (id int);
    create sequence public.zz_grant_probe_seq;
    create function public.zz_grant_probe_fn() returns int language sql as 'select 1';
    select array_to_string(array(select p from unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) p
             where has_table_privilege('anon', 'public.zz_grant_probe', p)), ','),
           array_to_string(array(select p from unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) p
             where has_table_privilege('authenticated', 'public.zz_grant_probe', p)), ','),
           has_sequence_privilege('anon', 'public.zz_grant_probe_seq', 'USAGE,SELECT,UPDATE'),
           has_function_privilege('anon', 'public.zz_grant_probe_fn()', 'EXECUTE'),
           (select coalesce(bool_or(a.grantee = 0), false) from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
             where p.oid = 'public.zz_grant_probe_fn()'::regprocedure and a.privilege_type = 'EXECUTE')
      into t_anon, t_auth, s_anon, f_anon, f_public;
    raise exception using errcode = 'P0001', message = 'probe rollback';
  exception when sqlstate 'P0001' then
    null; -- the probe objects are gone; the variables are kept
  end;
  insert into r values
    (15, 'must fail', 'a new table gives anon nothing', t_anon = '', coalesce(nullif(t_anon, ''), 'nothing')),
    (16, 'must fail', 'a new table gives authenticated nothing', t_auth = '', coalesce(nullif(t_auth, ''), 'nothing')),
    (17, 'must fail', 'a new sequence gives anon nothing', not s_anon, null),
    -- Left to each function's own migration (revoke ... from public, anon, authenticated):
    -- PUBLIC's EXECUTE on new functions is a global default, and removing it would
    -- also hit functions of extensions enabled later.
    (18, 'unsure', 'a new function is runnable by anon (through PUBLIC)', null, f_anon::text),
    (19, 'unsure', 'a new function: EXECUTE for PUBLIC', null, f_public::text);
end $$;

-- ── unsure: reported without a verdict ──
insert into r
select 20, 'unsure', 'supabase_admin''s own defaults in public (postgres cannot change them)', null,
  coalesce(string_agg(d.defaclobjtype::text || ':' || d.defaclacl::text, ' | '), 'none')
from pg_default_acl d join pg_namespace s on s.oid = d.defaclnamespace
where s.nspname = 'public' and d.defaclrole = 'supabase_admin'::regrole;

insert into r
select 21, 'unsure', 'anon can run the trigger function update_updated_at', null,
  has_function_privilege('anon', 'public.update_updated_at()', 'EXECUTE')::text;

insert into r
select 22, 'must pass', 'probe objects were rolled back', count(*) = 0, count(*) || ' left'
from pg_class c join pg_namespace s on s.oid = c.relnamespace
where s.nspname = 'public' and c.relname like 'zz_grant_probe%';

select n, grp, name, ok, detail from r order by n;
