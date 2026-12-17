-- books.translators becomes a list of names (text[]), one entry per translator.
--
-- Before this it was one text with names separated by ", ", and the editor split
-- it on every comma, so a name holding a comma ("John Smith, Jr.") came back as
-- two people. A list needs no separator.
--
-- The stored text is read with the rule lib/name-list.mjs namesFromPrinted uses
-- (cases: lib/name-list.test.mjs): ";" always separates; "," "and" "&" separate
-- only when every piece is a full name (two or more words, the last with two or
-- more letters); otherwise the whole text stays one entry. Repeats are dropped
-- (case ignored), first kept. On production, 16 December 2026: 30 of 555 books
-- had translators, 9 with a comma, all of them lists of full names.
--
-- ALTER ... TYPE keeps the column's grants (anon and authenticated may read it).

create function pg_temp.translator_list(t text) returns text[]
language plpgsql immutable as $$
declare
  seg text; piece text; pieces text[]; words text[]; ok boolean;
  found text[] := '{}';
begin
  if t is null then return null; end if;
  foreach seg in array string_to_array(t, ';') loop
    seg := btrim(regexp_replace(seg, '\s+', ' ', 'g'));
    continue when seg = '';
    pieces := regexp_split_to_array(seg, '\s*,\s*(?:and\s+|&\s*)?|\s+and\s+|\s*&\s*');
    ok := array_length(pieces, 1) > 1;
    if ok then
      foreach piece in array pieces loop
        words := string_to_array(btrim(piece), ' ');
        if coalesce(array_length(words, 1), 0) < 2
           or length(regexp_replace(words[array_length(words, 1)], '[^[:alpha:]]', '', 'g')) < 2 then
          ok := false;
        end if;
      end loop;
    end if;
    if ok then
      foreach piece in array pieces loop found := found || btrim(piece); end loop;
    else
      found := found || seg;
    end if;
  end loop;
  return (
    select array_agg(x order by i)
    from (select distinct on (lower(x)) x, i from unnest(found) with ordinality u(x, i) order by lower(x), i) d
  );
end $$;

alter table public.books
  alter column translators type text[] using pg_temp.translator_list(translators);

drop function pg_temp.translator_list(text);
