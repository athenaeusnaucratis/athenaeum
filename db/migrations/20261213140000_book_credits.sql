-- A book's full credits list, as its copyright page prints it: a JSON list of
-- {group?, role, name} in page order (lib/credits.mjs). The role fields
-- (editor, designer, photographer, ...) stay as they are and are filled from it.
-- Public like those fields, so it needs its own column grant (see the baseline).
-- Apply before the code that reads it: the book page selects books.credits.
alter table public.books
  add column credits jsonb not null default '[]'::jsonb
  constraint books_credits_is_list check (jsonb_typeof(credits) = 'array');

grant select (credits) on public.books to anon, authenticated;
