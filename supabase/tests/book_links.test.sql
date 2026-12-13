-- Cases for set_book_authors, set_book_chefs and merge_authors
-- (supabase/migrations/20261212130000_book_link_functions.sql).
-- Run against the DEVELOPMENT project only. It writes rows with fixed ids
-- (…f0xx), removes them again at the end, and returns one row per case:
--   n, grp (must pass / must fail / unsure), name, ok, detail.
-- "unsure" rows report what happened without a verdict.
-- Written before the functions; a case that errors because a function is
-- missing reports ok = false.

create temp table r (n int, grp text, name text, ok boolean, detail text) on commit preserve rows;

create function pg_temp.id(tag text) returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-00000000f0' || tag)::uuid
$$;

-- Fixture: books b1 b2 b3; authors a1..a5; chefs c1 c2.
-- b1: a1 (1), a2 (2), a5 as translator (3). b2: a2 (1), a3 (2). b3: chef c1 (1).
create function pg_temp.reset() returns void language plpgsql as $$
begin
  delete from public.books where id in (pg_temp.id('b1'), pg_temp.id('b2'), pg_temp.id('b3'));
  delete from public.authors where id in (pg_temp.id('a1'), pg_temp.id('a2'), pg_temp.id('a3'), pg_temp.id('a4'), pg_temp.id('a5'));
  delete from public.chefs where id in (pg_temp.id('c1'), pg_temp.id('c2'));
  insert into public.books (id, title) values (pg_temp.id('b1'), 'T-b1'), (pg_temp.id('b2'), 'T-b2'), (pg_temp.id('b3'), 'T-b3');
  insert into public.authors (id, full_name) values
    (pg_temp.id('a1'), 'a1'), (pg_temp.id('a2'), 'a2'), (pg_temp.id('a3'), 'a3'), (pg_temp.id('a4'), 'a4'), (pg_temp.id('a5'), 'a5');
  insert into public.chefs (id, full_name) values (pg_temp.id('c1'), 'c1'), (pg_temp.id('c2'), 'c2');
  insert into public.book_authors (book_id, author_id, author_order, role) values
    (pg_temp.id('b1'), pg_temp.id('a1'), 1, 'author'),
    (pg_temp.id('b1'), pg_temp.id('a2'), 2, 'author'),
    (pg_temp.id('b1'), pg_temp.id('a5'), 3, 'translator'),
    (pg_temp.id('b2'), pg_temp.id('a2'), 1, 'author'),
    (pg_temp.id('b2'), pg_temp.id('a3'), 2, 'author');
  insert into public.book_chefs (book_id, chef_id, chef_order) values (pg_temp.id('b3'), pg_temp.id('c1'), 1);
end $$;

-- "a1:1:author,a2:2:author" for a book's author links, ordered by author_order.
create function pg_temp.al(tag text) returns text language sql as $$
  select coalesce(string_agg(a.full_name || ':' || ba.author_order || ':' || coalesce(ba.role, ''), ',' order by ba.author_order, a.full_name), '')
  from public.book_authors ba join public.authors a on a.id = ba.author_id where ba.book_id = pg_temp.id(tag)
$$;
create function pg_temp.cl(tag text) returns text language sql as $$
  select coalesce(string_agg(c.full_name || ':' || bc.chef_order, ',' order by bc.chef_order), '')
  from public.book_chefs bc join public.chefs c on c.id = bc.chef_id where bc.book_id = pg_temp.id(tag)
$$;
create function pg_temp.exists_author(tag text) returns boolean language sql as $$
  select exists (select 1 from public.authors where id = pg_temp.id(tag))
$$;

create function pg_temp.rec(n int, grp text, name text, ok boolean, detail text) returns void language sql as $$
  insert into r values (n, grp, name, ok, detail)
$$;

do $$
declare got text; res json; err text;
begin
  -- ── set_book_authors ──────────────────────────────────────────────
  perform pg_temp.reset();
  begin
    perform public.set_book_authors(pg_temp.id('b1'), array[pg_temp.id('a3'), pg_temp.id('a1')]);
    got := pg_temp.al('b1');
    perform pg_temp.rec(1, 'must pass', 'replace keeps the given order, translator kept', got = 'a3:1:author,a1:2:author,a5:3:translator', got);
  exception when others then perform pg_temp.rec(1, 'must pass', 'replace keeps the given order, translator kept', false, sqlerrm); end;

  perform pg_temp.reset();
  begin
    perform public.set_book_authors(pg_temp.id('b1'), array[pg_temp.id('a2'), pg_temp.id('a1')]);
    got := pg_temp.al('b1');
    perform pg_temp.rec(2, 'must pass', 'order is the given order, not sorted', got = 'a2:1:author,a1:2:author,a5:3:translator', got);
  exception when others then perform pg_temp.rec(2, 'must pass', 'order is the given order, not sorted', false, sqlerrm); end;

  perform pg_temp.reset();
  begin
    perform public.set_book_authors(pg_temp.id('b1'), array[]::uuid[]);
    got := pg_temp.al('b1');
    perform pg_temp.rec(3, 'must pass', 'empty list clears authors, translator kept', got = 'a5:3:translator', got);
  exception when others then perform pg_temp.rec(3, 'must pass', 'empty list clears authors, translator kept', false, sqlerrm); end;

  perform pg_temp.reset();
  begin
    perform public.set_book_authors(pg_temp.id('b1'), array[pg_temp.id('a1'), pg_temp.id('a2'), pg_temp.id('a1')]);
    got := pg_temp.al('b1');
    perform pg_temp.rec(4, 'must pass', 'a repeated author is kept once, first place', got = 'a1:1:author,a2:2:author,a5:3:translator', got);
  exception when others then perform pg_temp.rec(4, 'must pass', 'a repeated author is kept once, first place', false, sqlerrm); end;

  perform pg_temp.reset();
  begin
    perform public.set_book_authors(pg_temp.id('b1'), array[pg_temp.id('a3')]);
    got := pg_temp.al('b2');
    perform pg_temp.rec(5, 'must pass', 'another book is untouched', got = 'a2:1:author,a3:2:author', got);
  exception when others then perform pg_temp.rec(5, 'must pass', 'another book is untouched', false, sqlerrm); end;

  perform pg_temp.reset();
  begin
    perform public.set_book_authors(pg_temp.id('b1'), array[pg_temp.id('a1'), pg_temp.id('ff')]);
    perform pg_temp.rec(6, 'must fail', 'unknown author: error, old authors kept', false, 'no error; now ' || pg_temp.al('b1'));
  exception when others then
    got := pg_temp.al('b1');
    perform pg_temp.rec(6, 'must fail', 'unknown author: error, old authors kept', got = 'a1:1:author,a2:2:author,a5:3:translator', sqlstate || ' ' || got);
  end;

  perform pg_temp.reset();
  begin
    perform public.set_book_authors(pg_temp.id('ff'), array[pg_temp.id('a1')]);
    perform pg_temp.rec(7, 'must fail', 'unknown book: error', false, 'no error');
  exception when others then
    perform pg_temp.rec(7, 'must fail', 'unknown book: error', sqlstate = 'P0002', sqlstate || ' ' || sqlerrm);
  end;

  perform pg_temp.reset();
  begin
    perform public.set_book_authors(pg_temp.id('b1'), array[pg_temp.id('a3'), null]);
    perform pg_temp.rec(8, 'must fail', 'null in the list: error, old authors kept', false, 'no error; now ' || pg_temp.al('b1'));
  exception when others then
    got := pg_temp.al('b1');
    perform pg_temp.rec(8, 'must fail', 'null in the list: error, old authors kept', got = 'a1:1:author,a2:2:author,a5:3:translator', sqlstate || ' ' || got);
  end;

  perform pg_temp.reset();
  begin
    perform public.set_book_authors(pg_temp.id('b1'), null);
    perform pg_temp.rec(9, 'must fail', 'null list: error, old authors kept', false, 'no error; now ' || pg_temp.al('b1'));
  exception when others then
    got := pg_temp.al('b1');
    perform pg_temp.rec(9, 'must fail', 'null list: error, old authors kept', got = 'a1:1:author,a2:2:author,a5:3:translator', sqlstate || ' ' || got);
  end;

  -- ── set_book_chefs ────────────────────────────────────────────────
  perform pg_temp.reset();
  begin
    perform public.set_book_chefs(pg_temp.id('b3'), array[pg_temp.id('c2'), pg_temp.id('c1')]);
    got := pg_temp.cl('b3');
    perform pg_temp.rec(10, 'must pass', 'chefs replaced in the given order', got = 'c2:1,c1:2', got);
  exception when others then perform pg_temp.rec(10, 'must pass', 'chefs replaced in the given order', false, sqlerrm); end;

  perform pg_temp.reset();
  begin
    perform public.set_book_chefs(pg_temp.id('b3'), array[]::uuid[]);
    got := pg_temp.cl('b3');
    perform pg_temp.rec(11, 'must pass', 'empty list clears chefs', got = '', got);
  exception when others then perform pg_temp.rec(11, 'must pass', 'empty list clears chefs', false, sqlerrm); end;

  perform pg_temp.reset();
  begin
    perform public.set_book_chefs(pg_temp.id('b3'), array[pg_temp.id('c1'), pg_temp.id('c1'), pg_temp.id('c2')]);
    got := pg_temp.cl('b3');
    perform pg_temp.rec(12, 'must pass', 'a repeated chef is kept once', got = 'c1:1,c2:2', got);
  exception when others then perform pg_temp.rec(12, 'must pass', 'a repeated chef is kept once', false, sqlerrm); end;

  perform pg_temp.reset();
  begin
    perform public.set_book_chefs(pg_temp.id('b3'), array[pg_temp.id('c2'), pg_temp.id('fe')]);
    perform pg_temp.rec(13, 'must fail', 'unknown chef: error, old chefs kept', false, 'no error; now ' || pg_temp.cl('b3'));
  exception when others then
    got := pg_temp.cl('b3');
    perform pg_temp.rec(13, 'must fail', 'unknown chef: error, old chefs kept', got = 'c1:1', sqlstate || ' ' || got);
  end;

  perform pg_temp.reset();
  begin
    perform public.set_book_chefs(pg_temp.id('ff'), array[pg_temp.id('c1')]);
    perform pg_temp.rec(14, 'must fail', 'chefs on unknown book: error', false, 'no error');
  exception when others then
    perform pg_temp.rec(14, 'must fail', 'chefs on unknown book: error', sqlstate = 'P0002', sqlstate || ' ' || sqlerrm);
  end;

  -- ── merge_authors ─────────────────────────────────────────────────
  perform pg_temp.reset();
  begin
    res := public.merge_authors(pg_temp.id('a1'), pg_temp.id('a2'));
    got := pg_temp.al('b1') || ' | ' || pg_temp.al('b2') || ' | a2 exists=' || pg_temp.exists_author('a2') || ' | moved=' || (res->>'moved') || ' dropped=' || (res->>'dropped');
    perform pg_temp.rec(15, 'must pass', 'merge a2 into a1: b1 drop, b2 move, a2 deleted',
      got = 'a1:1:author,a5:3:translator | a1:1:author,a3:2:author | a2 exists=false | moved=1 dropped=1', got);
  exception when others then perform pg_temp.rec(15, 'must pass', 'merge a2 into a1: b1 drop, b2 move, a2 deleted', false, sqlerrm); end;

  perform pg_temp.reset();
  begin
    res := public.merge_authors(pg_temp.id('a1'), pg_temp.id('a4'));
    got := 'a4 exists=' || pg_temp.exists_author('a4') || ' | moved=' || (res->>'moved') || ' dropped=' || (res->>'dropped') || ' | ' || pg_temp.al('b1');
    perform pg_temp.rec(16, 'must pass', 'merge an author with no books', got = 'a4 exists=false | moved=0 dropped=0 | a1:1:author,a2:2:author,a5:3:translator', got);
  exception when others then perform pg_temp.rec(16, 'must pass', 'merge an author with no books', false, sqlerrm); end;

  perform pg_temp.reset();
  begin
    res := public.merge_authors(pg_temp.id('a3'), pg_temp.id('a5'));
    got := pg_temp.al('b1');
    perform pg_temp.rec(17, 'must pass', 'a moved link keeps its role and place', got = 'a1:1:author,a2:2:author,a3:3:translator', got);
  exception when others then perform pg_temp.rec(17, 'must pass', 'a moved link keeps its role and place', false, sqlerrm); end;

  perform pg_temp.reset();
  begin
    res := public.merge_authors(pg_temp.id('a1'), pg_temp.id('a1'));
    perform pg_temp.rec(18, 'must fail', 'merge an author into itself: error, kept', false, 'no error; a1 exists=' || pg_temp.exists_author('a1'));
  exception when others then
    perform pg_temp.rec(18, 'must fail', 'merge an author into itself: error, kept', pg_temp.exists_author('a1') and pg_temp.al('b1') = 'a1:1:author,a2:2:author,a5:3:translator', sqlstate || ' ' || sqlerrm);
  end;

  perform pg_temp.reset();
  begin
    res := public.merge_authors(pg_temp.id('ff'), pg_temp.id('a2'));
    perform pg_temp.rec(19, 'must fail', 'keep author unknown: error, a2 and its links kept', false, 'no error; a2 exists=' || pg_temp.exists_author('a2'));
  exception when others then
    perform pg_temp.rec(19, 'must fail', 'keep author unknown: error, a2 and its links kept',
      sqlstate = 'P0002' and pg_temp.exists_author('a2') and pg_temp.al('b2') = 'a2:1:author,a3:2:author', sqlstate || ' ' || sqlerrm);
  end;

  perform pg_temp.reset();
  begin
    res := public.merge_authors(pg_temp.id('a1'), pg_temp.id('ff'));
    perform pg_temp.rec(20, 'must fail', 'remove author unknown: error', false, 'no error; ' || res::text);
  exception when others then
    perform pg_temp.rec(20, 'must fail', 'remove author unknown: error', sqlstate = 'P0002', sqlstate || ' ' || sqlerrm);
  end;

  perform pg_temp.reset();
  begin
    res := public.merge_authors(pg_temp.id('a1'), null);
    perform pg_temp.rec(21, 'must fail', 'null id: error', false, 'no error; ' || coalesce(res::text, 'null'));
  exception when others then
    perform pg_temp.rec(21, 'must fail', 'null id: error', true, sqlstate || ' ' || sqlerrm);
  end;

  -- ── Who may call them ─────────────────────────────────────────────
  begin
    perform pg_temp.rec(22, 'must fail', 'anon and authenticated cannot call any of the three',
      not (has_function_privilege('anon', 'public.set_book_authors(uuid, uuid[])', 'execute')
        or has_function_privilege('authenticated', 'public.set_book_authors(uuid, uuid[])', 'execute')
        or has_function_privilege('anon', 'public.set_book_chefs(uuid, uuid[])', 'execute')
        or has_function_privilege('authenticated', 'public.set_book_chefs(uuid, uuid[])', 'execute')
        or has_function_privilege('anon', 'public.merge_authors(uuid, uuid)', 'execute')
        or has_function_privilege('authenticated', 'public.merge_authors(uuid, uuid)', 'execute')), '');
  exception when others then perform pg_temp.rec(22, 'must fail', 'anon and authenticated cannot call any of the three', false, sqlerrm); end;

  begin
    perform pg_temp.rec(23, 'must pass', 'service_role can call all three',
      has_function_privilege('service_role', 'public.set_book_authors(uuid, uuid[])', 'execute')
      and has_function_privilege('service_role', 'public.set_book_chefs(uuid, uuid[])', 'execute')
      and has_function_privilege('service_role', 'public.merge_authors(uuid, uuid)', 'execute'), '');
  exception when others then perform pg_temp.rec(23, 'must pass', 'service_role can call all three', false, sqlerrm); end;

  -- ── Unsure: reported, no verdict ──────────────────────────────────
  perform pg_temp.reset();
  begin
    perform public.set_book_authors(pg_temp.id('b1'), array[pg_temp.id('a5')]);
    perform pg_temp.rec(24, 'unsure', 'the translator is also given as an author', null, 'no error; now ' || pg_temp.al('b1'));
  exception when others then perform pg_temp.rec(24, 'unsure', 'the translator is also given as an author', null, sqlstate || ' ' || sqlerrm || '; now ' || pg_temp.al('b1')); end;

  perform pg_temp.reset();
  begin
    res := public.merge_authors(pg_temp.id('a1'), pg_temp.id('a5'));
    perform pg_temp.rec(25, 'unsure', 'merge a translator into an author of the same book', null, res::text || '; now ' || pg_temp.al('b1'));
  exception when others then perform pg_temp.rec(25, 'unsure', 'merge a translator into an author of the same book', null, sqlstate || ' ' || sqlerrm); end;

  -- Leave nothing behind.
  delete from public.books where id in (pg_temp.id('b1'), pg_temp.id('b2'), pg_temp.id('b3'));
  delete from public.authors where id in (pg_temp.id('a1'), pg_temp.id('a2'), pg_temp.id('a3'), pg_temp.id('a4'), pg_temp.id('a5'));
  delete from public.chefs where id in (pg_temp.id('c1'), pg_temp.id('c2'));
end $$;

select n, grp, name, ok, detail from r order by n;
