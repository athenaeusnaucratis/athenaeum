-- Phase 2, step 2: private fields private, and no write grants for the public key.
-- Run AFTER the code in the same pull request is live: the public pages must
-- already have stopped reading location, read_status and capture_method.
-- Applied through the Supabase migration tool as "private_fields_and_grants";
-- the version Supabase assigns is recorded in the pull request.

-- 1. The public key may read 38 of the 42 columns of books. Left out:
--    location, read_status, capture_method, metadata.
revoke select on public.books from anon, authenticated;
grant select (
  id, title, subtitle, isbn_13, isbn_10, publisher_id, publication_year,
  edition, printing_number, language, original_language, country_of_origin,
  page_count, format, dimensions, cover_image_url, cover_thumbnail_url,
  condition, estimated_value_usd, value_last_checked, open_library_id,
  contributed_to_ol, notes, created_at, updated_at, description,
  photographer, designer, illustrator, translators, editor, food_stylist,
  cover_photographer, cover_designer, art_director, text_by,
  is_signed, signed_notes
) on public.books to anon, authenticated;

-- 2. These four read policies were TO anon only; the other 11 tables use
--    TO public. Make a signed-in session read the same rows as a visitor.
alter policy read_books on public.books to anon, authenticated;
alter policy read_authors on public.authors to anon, authenticated;
alter policy read_book_authors on public.book_authors to anon, authenticated;
alter policy read_publishers on public.publishers to anon, authenticated;

-- 3. Every table write in app/ and lib/ uses the service-role client, so the
--    public key needs no write grants. Row-level security was the only thing
--    refusing a visitor's write; a table created later without it would be open.
revoke insert, update, delete, truncate, trigger, references
  on all tables in schema public from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke insert, update, delete, truncate, trigger, references
  on tables from anon, authenticated;
