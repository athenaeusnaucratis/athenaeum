-- save_price adds no history row when the save repeats the book's latest one:
-- the same value in cents, the same source (exact text), on the same UTC day.
-- A lookup run twice in a row wrote 37 such rows before 2026-12-16 (deleted
-- that day; copy in audits/2026-12-16-value-history-repeats-before.json).
-- The value, checked date and source rows are written as before.
-- Cases: db/tests/save_price.test.sql (17-26).
create or replace function public.save_price(p_book_id uuid, p_value numeric, p_source text, p_sources jsonb)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  last_row public.value_history%rowtype;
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

  select * into last_row from public.value_history
  where book_id = p_book_id order by recorded_at desc, id desc limit 1;

  if not (found
          and last_row.value_usd = round(p_value, 2)
          and last_row.source = p_source
          and (last_row.recorded_at at time zone 'utc')::date = (now() at time zone 'utc')::date) then
    insert into public.value_history (book_id, value_usd, source) values (p_book_id, p_value, p_source);
  end if;

  update public.books
  set estimated_value_usd = p_value, value_last_checked = current_date
  where id = p_book_id;
end
$$;

revoke all on function public.save_price(uuid, numeric, text, jsonb) from public, anon, authenticated;
grant execute on function public.save_price(uuid, numeric, text, jsonb) to service_role;
