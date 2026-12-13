-- Replace a book's authors, replace a book's chefs, and merge two authors,
-- each as one transaction: if any step fails, nothing is changed.
-- Before this, each was several separate requests from the API routes, and a
-- failure after the delete left a book with no authors or chefs.
--
-- Called with the service role only (app/api/books/[id]/route.js,
-- app/api/authors/merge/route.js). Cases: supabase/tests/book_links.test.sql.
-- Errors: P0002 = book or author not found, 22004 = null id or list,
-- 22023 = an author merged into itself. Anything else (an unknown author or
-- chef id, say) is the database's own error, and the call changes nothing.

-- A book's authors, in the given order. Only author-role links are replaced;
-- other roles (translator, when used) stay. A repeated id is kept once, at its
-- first place. An empty list clears the authors.
create or replace function public.set_book_authors(p_book_id uuid, p_author_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if p_author_ids is null then
    raise exception 'author list is required (an empty list clears the authors)' using errcode = '22004';
  end if;
  if array_position(p_author_ids, null) is not null then
    raise exception 'author list contains an empty id' using errcode = '22004';
  end if;
  perform 1 from public.books where id = p_book_id for update;
  if not found then
    raise exception 'book % not found', p_book_id using errcode = 'P0002';
  end if;

  delete from public.book_authors
  where book_id = p_book_id and coalesce(role, 'author') = 'author';

  insert into public.book_authors (book_id, author_id, author_order, role)
  select p_book_id, author_id, row_number() over (order by first_pos), 'author'
  from (
    select author_id, min(pos) as first_pos
    from unnest(p_author_ids) with ordinality as t(author_id, pos)
    group by author_id
  ) d;
end
$$;

-- A book's chefs, in the given order. A repeated id is kept once, at its first
-- place. An empty list clears the chefs.
create or replace function public.set_book_chefs(p_book_id uuid, p_chef_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if p_chef_ids is null then
    raise exception 'chef list is required (an empty list clears the chefs)' using errcode = '22004';
  end if;
  if array_position(p_chef_ids, null) is not null then
    raise exception 'chef list contains an empty id' using errcode = '22004';
  end if;
  perform 1 from public.books where id = p_book_id for update;
  if not found then
    raise exception 'book % not found', p_book_id using errcode = 'P0002';
  end if;

  delete from public.book_chefs where book_id = p_book_id;

  insert into public.book_chefs (book_id, chef_id, chef_order)
  select p_book_id, chef_id, row_number() over (order by first_pos)
  from (
    select chef_id, min(pos) as first_pos
    from unnest(p_chef_ids) with ordinality as t(chef_id, pos)
    group by chef_id
  ) d;
end
$$;

-- Merge author p_remove_id into p_keep_id: each book link moves to the kept
-- author, keeping its role and place, or is dropped where the book already
-- has the kept author. Then the removed author is deleted.
-- Returns {"moved": n, "dropped": n}.
create or replace function public.merge_authors(p_keep_id uuid, p_remove_id uuid)
returns json
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_moved integer;
  v_dropped integer;
begin
  if p_keep_id is null or p_remove_id is null then
    raise exception 'both author ids are required' using errcode = '22004';
  end if;
  if p_keep_id = p_remove_id then
    raise exception 'an author cannot be merged into itself' using errcode = '22023';
  end if;
  perform 1 from public.authors where id = p_keep_id for update;
  if not found then
    raise exception 'author to keep % not found', p_keep_id using errcode = 'P0002';
  end if;
  perform 1 from public.authors where id = p_remove_id for update;
  if not found then
    raise exception 'author to remove % not found', p_remove_id using errcode = 'P0002';
  end if;

  with dropped as (
    delete from public.book_authors r
    where r.author_id = p_remove_id
      and exists (select 1 from public.book_authors k where k.book_id = r.book_id and k.author_id = p_keep_id)
    returning 1
  )
  select count(*) into v_dropped from dropped;

  with moved as (
    update public.book_authors set author_id = p_keep_id where author_id = p_remove_id
    returning 1
  )
  select count(*) into v_moved from moved;

  delete from public.authors where id = p_remove_id;

  return json_build_object('moved', v_moved, 'dropped', v_dropped);
end
$$;

-- Only the server (service role) may call these. Functions are executable by
-- everyone by default, so take that away first.
revoke all on function public.set_book_authors(uuid, uuid[]) from public, anon, authenticated;
revoke all on function public.set_book_chefs(uuid, uuid[]) from public, anon, authenticated;
revoke all on function public.merge_authors(uuid, uuid) from public, anon, authenticated;
grant execute on function public.set_book_authors(uuid, uuid[]) to service_role;
grant execute on function public.set_book_chefs(uuid, uuid[]) to service_role;
grant execute on function public.merge_authors(uuid, uuid) to service_role;
