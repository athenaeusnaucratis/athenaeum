-- Cases for save_price (db/migrations/20261213120000_save_price.sql and
-- 20261216120000_save_price_skip_repeat.sql: cases 17-26).
-- Run against the DEVELOPMENT project only. Writes rows with fixed ids (…f1xx),
-- removes them at the end, returns one row per case: n, grp, name, ok, detail.
-- Fixture: book a1 worth 15 with one history row and source rows ebay 10,
-- abebooks 20; book a2 worth 7 with source row ebay 7.

create temp table r (n int, grp text, name text, ok boolean, detail text) on commit preserve rows;

create function pg_temp.id(tag text) returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-00000000f1' || tag)::uuid
$$;

create function pg_temp.reset() returns void language plpgsql as $$
begin
  delete from public.books where id in (pg_temp.id('a1'), pg_temp.id('a2'));
  insert into public.books (id, title, estimated_value_usd, value_last_checked) values
    (pg_temp.id('a1'), 'T-p1', 15, date '2026-01-01'), (pg_temp.id('a2'), 'T-p2', 7, date '2026-01-01');
  insert into public.value_history (book_id, value_usd, source) values (pg_temp.id('a1'), 15, 'ebay+abebooks');
  insert into public.book_source_prices (book_id, source, value_usd) values
    (pg_temp.id('a1'), 'ebay', 10), (pg_temp.id('a1'), 'abebooks', 20), (pg_temp.id('a2'), 'ebay', 7);
end $$;

-- "value | checked today? | history rows (their sources, sorted) | source rows"
-- (Sources are listed, not "the latest": rows written in one transaction share a timestamp.)
create function pg_temp.st(tag text) returns text language sql as $$
  select b.estimated_value_usd::text
    || ' | ' || (b.value_last_checked = current_date)::text
    || ' | ' || (select count(*) from public.value_history v where v.book_id = b.id)::text
    || ' (' || coalesce((select string_agg(v.source, ',' order by v.source) from public.value_history v where v.book_id = b.id), '') || ')'
    || ' | ' || coalesce((select string_agg(s.source || ':' || s.value_usd::text || ':' || coalesce(s.listings::text, '-') || ':' || coalesce(s.note, '-'), ',' order by s.source)
                          from public.book_source_prices s where s.book_id = b.id), '')
  from public.books b where b.id = pg_temp.id(tag)
$$;

create function pg_temp.rec(n int, grp text, name text, ok boolean, detail text) returns void language sql as $$
  insert into r values (n, grp, name, ok, detail)
$$;

do $$
declare got text;
  unchanged constant text := '15.00 | false | 1 (ebay+abebooks) | abebooks:20.00:-:-,ebay:10.00:-:-';
begin
  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('a1'), 27.25, 'ebay+abebooks',
      '[{"name":"ebay","value":24.5,"listings":7,"low":12,"high":60,"note":null},{"name":"abebooks","value":30,"listings":3,"low":20,"high":45,"note":"first edition"}]'::jsonb);
    got := pg_temp.st('a1');
    perform pg_temp.rec(1, 'must pass', 'lookup: value, date, history row and source rows replaced',
      got = '27.25 | true | 2 (ebay+abebooks,ebay+abebooks) | abebooks:30.00:3:first edition,ebay:24.50:7:-', got);
  exception when others then perform pg_temp.rec(1, 'must pass', 'lookup: value, date, history row and source rows replaced', false, sqlstate || ' ' || sqlerrm); end;

  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('a1'), 40, 'ai_estimate', '[]'::jsonb);
    got := pg_temp.st('a1');
    perform pg_temp.rec(2, 'must pass', 'empty source list clears the source rows', got = '40.00 | true | 2 (ai_estimate,ebay+abebooks) | ', got);
  exception when others then perform pg_temp.rec(2, 'must pass', 'empty source list clears the source rows', false, sqlstate || ' ' || sqlerrm); end;

  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('a1'), 45, 'manual', null);
    got := pg_temp.st('a1');
    perform pg_temp.rec(3, 'must pass', 'manual (null sources): source rows kept', got = '45.00 | true | 2 (ebay+abebooks,manual) | abebooks:20.00:-:-,ebay:10.00:-:-', got);
  exception when others then perform pg_temp.rec(3, 'must pass', 'manual (null sources): source rows kept', false, sqlstate || ' ' || sqlerrm); end;

  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('a1'), 10.005, 'manual', null);
    got := pg_temp.st('a1');
    perform pg_temp.rec(4, 'must pass', 'three decimals round to cents', got like '10.01 |%', got);
  exception when others then perform pg_temp.rec(4, 'must pass', 'three decimals round to cents', false, sqlstate || ' ' || sqlerrm); end;

  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('a1'), 27.25, 'ebay', '[{"name":"ebay","value":27.25}]'::jsonb);
    got := pg_temp.st('a2');
    perform pg_temp.rec(5, 'must pass', 'another book is untouched', got = '7.00 | false | 0 () | ebay:7.00:-:-', got);
  exception when others then perform pg_temp.rec(5, 'must pass', 'another book is untouched', false, sqlstate || ' ' || sqlerrm); end;

  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('ff'), 20, 'manual', null);
    perform pg_temp.rec(6, 'must fail', 'unknown book', false, 'no error');
  exception when others then perform pg_temp.rec(6, 'must fail', 'unknown book', sqlstate = 'P0002', sqlstate || ' ' || sqlerrm); end;

  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('a1'), 0, 'manual', null);
    perform pg_temp.rec(7, 'must fail', 'value 0: error, nothing changed', false, 'no error; ' || pg_temp.st('a1'));
  exception when others then got := pg_temp.st('a1'); perform pg_temp.rec(7, 'must fail', 'value 0: error, nothing changed', got = unchanged, sqlstate || ' ' || got); end;

  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('a1'), null, 'manual', null);
    perform pg_temp.rec(8, 'must fail', 'value null: error, nothing changed', false, 'no error; ' || pg_temp.st('a1'));
  exception when others then got := pg_temp.st('a1'); perform pg_temp.rec(8, 'must fail', 'value null: error, nothing changed', got = unchanged, sqlstate || ' ' || got); end;

  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('a1'), 27, 'ebay+abebooks', '[{"name":"ebay","value":24},{"name":"abebooks","value":null}]'::jsonb);
    perform pg_temp.rec(9, 'must fail', 'a source row without a value: error, nothing changed', false, 'no error; ' || pg_temp.st('a1'));
  exception when others then got := pg_temp.st('a1'); perform pg_temp.rec(9, 'must fail', 'a source row without a value: error, nothing changed', got = unchanged, sqlstate || ' ' || got); end;

  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('a1'), 27, 'ebay', '[{"name":"ebay","value":24},{"name":"ebay","value":30}]'::jsonb);
    perform pg_temp.rec(10, 'must fail', 'the same source twice: error, nothing changed', false, 'no error; ' || pg_temp.st('a1'));
  exception when others then got := pg_temp.st('a1'); perform pg_temp.rec(10, 'must fail', 'the same source twice: error, nothing changed', got = unchanged, sqlstate || ' ' || got); end;

  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('a1'), 27, 'ebay', '{"name":"ebay","value":24}'::jsonb);
    perform pg_temp.rec(11, 'must fail', 'sources not a list: error, nothing changed', false, 'no error; ' || pg_temp.st('a1'));
  exception when others then got := pg_temp.st('a1'); perform pg_temp.rec(11, 'must fail', 'sources not a list: error, nothing changed', got = unchanged, sqlstate || ' ' || got); end;

  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('a1'), 1000000, 'manual', null);
    perform pg_temp.rec(12, 'must fail', 'value too large: error, nothing changed', false, 'no error; ' || pg_temp.st('a1'));
  exception when others then got := pg_temp.st('a1'); perform pg_temp.rec(12, 'must fail', 'value too large: error, nothing changed', got = unchanged, sqlstate || ' ' || got); end;

  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('a1'), 20, '  ', null);
    perform pg_temp.rec(13, 'must fail', 'blank source: error, nothing changed', false, 'no error; ' || pg_temp.st('a1'));
  exception when others then got := pg_temp.st('a1'); perform pg_temp.rec(13, 'must fail', 'blank source: error, nothing changed', got = unchanged, sqlstate || ' ' || got); end;

  perform pg_temp.rec(14, 'must fail', 'anon and authenticated cannot call it',
    not (has_function_privilege('anon', 'public.save_price(uuid, numeric, text, jsonb)', 'execute')
      or has_function_privilege('authenticated', 'public.save_price(uuid, numeric, text, jsonb)', 'execute')), '');
  perform pg_temp.rec(15, 'must pass', 'service_role can call it',
    has_function_privilege('service_role', 'public.save_price(uuid, numeric, text, jsonb)', 'execute'), '');

  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('a1'), 27, 'ebay', '[{"name":"ebay","value":24,"listings":2.5}]'::jsonb);
    perform pg_temp.rec(16, 'unsure', 'listings 2.5 reaching the database', null, 'no error; ' || pg_temp.st('a1'));
  exception when others then perform pg_temp.rec(16, 'unsure', 'listings 2.5 reaching the database', null, sqlstate || ' ' || sqlerrm || '; ' || pg_temp.st('a1')); end;

  -- Repeats (20261216120000_save_price_skip_repeat.sql): a save that repeats the book's
  -- latest history row (same value in cents, same source, same UTC day) adds no row;
  -- the value, checked date and source rows are still written.
  -- The fixture's history row is written in this transaction, so it is "today".
  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('a1'), 15, 'ebay+abebooks', null);
    got := pg_temp.st('a1');
    perform pg_temp.rec(17, 'must pass', 'repeat of the latest row today: no new history row, date updated',
      got = '15.00 | true | 1 (ebay+abebooks) | abebooks:20.00:-:-,ebay:10.00:-:-', got);
  exception when others then perform pg_temp.rec(17, 'must pass', 'repeat of the latest row today: no new history row, date updated', false, sqlstate || ' ' || sqlerrm); end;

  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('a1'), 15.004, 'ebay+abebooks', null);
    got := pg_temp.st('a1');
    perform pg_temp.rec(18, 'must pass', 'repeat after rounding to cents (15.004 = 15.00): no new row',
      got = '15.00 | true | 1 (ebay+abebooks) | abebooks:20.00:-:-,ebay:10.00:-:-', got);
  exception when others then perform pg_temp.rec(18, 'must pass', 'repeat after rounding to cents (15.004 = 15.00): no new row', false, sqlstate || ' ' || sqlerrm); end;

  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('a1'), 15, 'ebay+abebooks', '[{"name":"ebay","value":14},{"name":"abebooks","value":16}]'::jsonb);
    got := pg_temp.st('a1');
    perform pg_temp.rec(19, 'must pass', 'repeat: source rows still replaced',
      got = '15.00 | true | 1 (ebay+abebooks) | abebooks:16.00:-:-,ebay:14.00:-:-', got);
  exception when others then perform pg_temp.rec(19, 'must pass', 'repeat: source rows still replaced', false, sqlstate || ' ' || sqlerrm); end;

  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('a1'), 15, 'ai_estimate', null);
    got := pg_temp.st('a1');
    perform pg_temp.rec(20, 'must fail', 'near miss: same value, other source: row added',
      got = '15.00 | true | 2 (ai_estimate,ebay+abebooks) | abebooks:20.00:-:-,ebay:10.00:-:-', got);
  exception when others then perform pg_temp.rec(20, 'must fail', 'near miss: same value, other source: row added', false, sqlstate || ' ' || sqlerrm); end;

  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('a1'), 15.01, 'ebay+abebooks', null);
    got := pg_temp.st('a1');
    perform pg_temp.rec(21, 'must fail', 'near miss: one cent more: row added',
      got = '15.01 | true | 2 (ebay+abebooks,ebay+abebooks) | abebooks:20.00:-:-,ebay:10.00:-:-', got);
  exception when others then perform pg_temp.rec(21, 'must fail', 'near miss: one cent more: row added', false, sqlstate || ' ' || sqlerrm); end;

  perform pg_temp.reset();
  begin
    update public.value_history set recorded_at = now() - interval '1 day' where book_id = pg_temp.id('a1');
    perform public.save_price(pg_temp.id('a1'), 15, 'ebay+abebooks', null);
    got := pg_temp.st('a1');
    perform pg_temp.rec(22, 'must fail', 'near miss: same value and source, yesterday: row added',
      got = '15.00 | true | 2 (ebay+abebooks,ebay+abebooks) | abebooks:20.00:-:-,ebay:10.00:-:-', got);
  exception when others then perform pg_temp.rec(22, 'must fail', 'near miss: same value and source, yesterday: row added', false, sqlstate || ' ' || sqlerrm); end;

  perform pg_temp.reset();
  begin
    -- A then B earlier today, then A again: the price really moved, so A is kept.
    update public.value_history set recorded_at = now() - interval '2 minutes' where book_id = pg_temp.id('a1');
    insert into public.value_history (book_id, value_usd, source, recorded_at) values (pg_temp.id('a1'), 30, 'ebay+abebooks', now() - interval '1 minute');
    perform public.save_price(pg_temp.id('a1'), 15, 'ebay+abebooks', null);
    got := pg_temp.st('a1');
    perform pg_temp.rec(23, 'must fail', 'near miss: matches an earlier row, not the latest: row added',
      got = '15.00 | true | 3 (ebay+abebooks,ebay+abebooks,ebay+abebooks) | abebooks:20.00:-:-,ebay:10.00:-:-', got);
  exception when others then perform pg_temp.rec(23, 'must fail', 'near miss: matches an earlier row, not the latest: row added', false, sqlstate || ' ' || sqlerrm); end;

  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('a2'), 7, 'ebay', null);
    got := pg_temp.st('a2');
    perform pg_temp.rec(24, 'must fail', 'no history yet: row added', got = '7.00 | true | 1 (ebay) | ebay:7.00:-:-', got);
  exception when others then perform pg_temp.rec(24, 'must fail', 'no history yet: row added', false, sqlstate || ' ' || sqlerrm); end;

  perform pg_temp.reset();
  begin
    perform public.save_price(pg_temp.id('a1'), 15, 'EBAY+abebooks', null);
    got := pg_temp.st('a1');
    perform pg_temp.rec(25, 'must fail', 'near miss: source differs in case only: row added',
      got = '15.00 | true | 2 (ebay+abebooks,EBAY+abebooks) | abebooks:20.00:-:-,ebay:10.00:-:-', got);  -- the database's collation sorts lower case first
  exception when others then perform pg_temp.rec(25, 'must fail', 'near miss: source differs in case only: row added', false, sqlstate || ' ' || sqlerrm); end;

  perform pg_temp.reset();
  begin
    -- "Today" is the UTC day: a row from 23:59 UTC yesterday counts as yesterday,
    -- whatever the owner's local date was.
    update public.value_history set recorded_at = date_trunc('day', now() at time zone 'utc') at time zone 'utc' - interval '1 second' where book_id = pg_temp.id('a1');
    perform public.save_price(pg_temp.id('a1'), 15, 'ebay+abebooks', null);
    perform pg_temp.rec(26, 'unsure', 'repeat across UTC midnight', null, pg_temp.st('a1'));
  exception when others then perform pg_temp.rec(26, 'unsure', 'repeat across UTC midnight', null, sqlstate || ' ' || sqlerrm); end;

  delete from public.books where id in (pg_temp.id('a1'), pg_temp.id('a2'));
end $$;

select n, grp, name, ok, detail from r order by n;
