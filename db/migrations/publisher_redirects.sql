-- Old publisher ids that were merged into another record. The publisher page
-- answers an old id with a permanent (308) redirect to the record it became.
--
-- Whoever merges publishers in future must, in the same transaction:
--   insert into publisher_redirects (old_id, new_id) values (<removed>, <kept>);
--   update publisher_redirects set new_id = <kept> where new_id = <removed>;
-- so a redirect never points at a record that no longer exists.
-- If the kept record is later deleted outright, its redirects go with it
-- (on delete cascade) and the old address becomes a plain 404.

create table if not exists public.publisher_redirects (
  old_id     uuid primary key,
  new_id     uuid not null references public.publishers(id) on delete cascade,
  merged_at  timestamptz not null default now(),
  check (old_id <> new_id)
);

create index if not exists publisher_redirects_new_id on public.publisher_redirects (new_id);

alter table public.publisher_redirects enable row level security;

create policy read_publisher_redirects on public.publisher_redirects
  for select to anon, authenticated using (true);

revoke all on public.publisher_redirects from anon, authenticated;
grant select on public.publisher_redirects to anon, authenticated;
