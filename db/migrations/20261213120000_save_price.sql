-- Save a book's price in one transaction: books.estimated_value_usd and
-- value_last_checked, a value_history row, and (for a lookup) the per-source
-- rows in book_source_prices. If any part fails, nothing changes.
-- p_sources: a JSON list of {name, value, listings, low, high, note} replaces the
-- book's source rows (an empty list clears them); null leaves them as they are
-- (a value typed by the owner).
-- Called with the service role only, through lib/save-price.mjs.
-- Cases: db/tests/save_price.test.sql
-- Errors: P0002 book not found; 22023 value not positive or sources not a list;
-- 22004 no source. Anything else is the database's own error.
create or replace function public.save_price(p_book_id uuid, p_value numeric, p_source text, p_sources jsonb)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if p_value is null or p_value <= 0 then
    raise exception 'price must be a positive number' using errcode = '22023';
  end if;
  if p_source is null or btrim(p_source) = '' then
    raise exception 'price source is required' using errcode = '22004';
  end if;
  if p_sources is not null and jsonb_typeof(p_sources) <> 'array' then
    raise exception 'price sources must be a list' using errcode = '22023';
  end if;
  perform 1 from public.books where id = p_book_id for update;
  if not found then
    raise exception 'book % not found', p_book_id using errcode = 'P0002';
  end if;

  if p_sources is not null then
    delete from public.book_source_prices where book_id = p_book_id;
    insert into public.book_source_prices (book_id, source, value_usd, listings, low_usd, high_usd, note)
    select p_book_id, s->>'name', (s->>'value')::numeric, (s->>'listings')::integer,
           (s->>'low')::numeric, (s->>'high')::numeric, s->>'note'
    from jsonb_array_elements(p_sources) as s;
  end if;

  insert into public.value_history (book_id, value_usd, source) values (p_book_id, p_value, p_source);

  update public.books
  set estimated_value_usd = p_value, value_last_checked = current_date
  where id = p_book_id;
end
$$;

revoke all on function public.save_price(uuid, numeric, text, jsonb) from public, anon, authenticated;
grant execute on function public.save_price(uuid, numeric, text, jsonb) to service_role;
