-- Baseline: the public schema of the live project as of 2026-12-12, read from its
-- catalogue (pg_attribute, pg_constraint, pg_indexes, pg_policies, grants).
-- Running this on an empty Supabase project gives the same tables, keys,
-- indexes, row-level security, policies and grants. Every later schema change
-- goes in its own file in this folder.
--
-- Not covered: auth (users are created in each project), storage files, and data.

-- ── Types ────────────────────────────────────────────────────────────────
create type public.book_condition as enum ('mint', 'very_good', 'good', 'fair', 'poor');
create type public.capture_method as enum ('barcode_scan', 'cover_scan', 'manual', 'csv_import', 'cover_ocr');
create type public.read_status as enum ('unread', 'reading', 'read', 'reference');

-- ── Function used by the books trigger ───────────────────────────────────
create or replace function public.update_updated_at()
 returns trigger
 language plpgsql
 set search_path to 'public', 'pg_temp'
as $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

-- ── Tables ───────────────────────────────────────────────────────────────
create table public.publishers (
  id uuid default gen_random_uuid() not null,
  name text not null,
  country text,
  notes text,
  created_at timestamp with time zone default now(),
  founded_year integer,
  defunct_year integer,
  city text,
  website text
);

create table public.publisher_redirects (
  old_id uuid not null,
  new_id uuid not null,
  merged_at timestamp with time zone default now() not null
);

create table public.authors (
  id uuid default gen_random_uuid() not null,
  full_name text not null,
  sort_name text,
  nationality text,
  notes text,
  created_at timestamp with time zone default now(),
  bio text,
  birth_year integer,
  photo_url text
);

create table public.chefs (
  id uuid default gen_random_uuid() not null,
  full_name text not null,
  sort_name text,
  bio text,
  photo_url text,
  nationality text,
  birth_year integer,
  specialties text,
  notes text,
  created_at timestamp with time zone default now(),
  death_year integer,
  restaurants text
);

create table public.books (
  id uuid default gen_random_uuid() not null,
  title text not null,
  subtitle text,
  isbn_13 text,
  isbn_10 text,
  publisher_id uuid,
  publication_year integer,
  edition text,
  printing_number text,
  language text default 'English'::text,
  country_of_origin text,
  page_count integer,
  format text,
  dimensions text,
  cover_image_url text,
  cover_thumbnail_url text,
  condition public.book_condition,
  estimated_value_usd numeric(8,2),
  value_last_checked date,
  open_library_id text,
  contributed_to_ol boolean default false,
  capture_method public.capture_method default 'manual'::public.capture_method,
  metadata jsonb default '{}'::jsonb,
  notes text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  read_status public.read_status default 'unread'::public.read_status,
  description text,
  photographer text,
  designer text,
  illustrator text,
  location text,
  translators text,
  original_language text,
  editor text,
  food_stylist text,
  cover_photographer text,
  cover_designer text,
  art_director text,
  text_by text,
  is_signed boolean default false not null,
  signed_notes text,
  description_source text
);

create table public.book_authors (
  book_id uuid not null,
  author_id uuid not null,
  role text default 'author'::text,
  author_order integer default 1
);

create table public.book_chefs (
  id uuid default gen_random_uuid() not null,
  book_id uuid not null,
  chef_id uuid not null,
  chef_order integer default 1,
  created_at timestamp with time zone default now()
);

create table public.classes (
  id uuid default gen_random_uuid() not null,
  notation text not null,
  name text not null,
  level text not null,
  parent_id uuid,
  description text,
  sort_order integer default 0 not null,
  created_at timestamp with time zone default now() not null
);

create table public.book_classes (
  book_id uuid not null,
  class_id uuid not null,
  is_primary boolean default false not null,
  created_at timestamp with time zone default now() not null
);

create table public.cuisines (
  id uuid default gen_random_uuid() not null,
  name text not null,
  sort_order integer default 0 not null,
  created_at timestamp with time zone default now() not null
);

create table public.book_cuisines (
  book_id uuid not null,
  cuisine_id uuid not null,
  created_at timestamp with time zone default now() not null
);

create table public.collections (
  id uuid default gen_random_uuid() not null,
  name text not null,
  description text,
  created_at timestamp with time zone default now()
);

create table public.book_collections (
  book_id uuid not null,
  collection_id uuid not null
);

create table public.book_images (
  id uuid default gen_random_uuid() not null,
  book_id uuid not null,
  image_url text not null,
  storage_path text,
  sort_order integer default 0,
  is_cover boolean default false,
  created_at timestamp with time zone default now()
);

create table public.value_history (
  id uuid default gen_random_uuid() not null,
  book_id uuid,
  value_usd numeric(10,2) not null,
  source text,
  recorded_at timestamp with time zone default now()
);

create table public.book_source_prices (
  book_id uuid not null,
  source text not null,
  value_usd numeric(10,2) not null,
  listings integer,
  low_usd numeric(10,2),
  high_usd numeric(10,2),
  note text,
  checked_at timestamp with time zone default now() not null
);

-- ── Primary keys, unique and check constraints ──────────────────────────
alter table public.authors add constraint authors_pkey primary key (id);
alter table public.book_authors add constraint book_authors_pkey primary key (book_id, author_id);
alter table public.book_chefs add constraint book_chefs_pkey primary key (id);
alter table public.book_chefs add constraint book_chefs_book_id_chef_id_key unique (book_id, chef_id);
alter table public.book_classes add constraint book_classes_pkey primary key (book_id, class_id);
alter table public.book_collections add constraint book_collections_pkey primary key (book_id, collection_id);
alter table public.book_cuisines add constraint book_cuisines_pkey primary key (book_id, cuisine_id);
alter table public.book_images add constraint book_images_pkey primary key (id);
alter table public.book_source_prices add constraint book_source_prices_pkey primary key (book_id, source);
alter table public.books add constraint books_pkey primary key (id);
alter table public.books add constraint books_description_source_check check (((description_source is null) or (description_source = any (array['ai'::text, 'manual'::text, 'catalogue'::text]))));
alter table public.chefs add constraint chefs_pkey primary key (id);
alter table public.classes add constraint classes_pkey primary key (id);
alter table public.classes add constraint classes_notation_key unique (notation);
alter table public.classes add constraint classes_level_check check ((level = any (array['field'::text, 'domain'::text, 'genre'::text, 'subcategory'::text])));
alter table public.collections add constraint collections_pkey primary key (id);
alter table public.collections add constraint collections_name_key unique (name);
alter table public.cuisines add constraint cuisines_pkey primary key (id);
alter table public.cuisines add constraint cuisines_name_key unique (name);
alter table public.publisher_redirects add constraint publisher_redirects_pkey primary key (old_id);
alter table public.publisher_redirects add constraint publisher_redirects_check check ((old_id <> new_id));
alter table public.publishers add constraint publishers_pkey primary key (id);
alter table public.publishers add constraint publishers_name_key unique (name);
alter table public.value_history add constraint value_history_pkey primary key (id);

-- ── Foreign keys ─────────────────────────────────────────────────────────
alter table public.book_authors add constraint book_authors_author_id_fkey foreign key (author_id) references public.authors(id) on delete cascade;
alter table public.book_authors add constraint book_authors_book_id_fkey foreign key (book_id) references public.books(id) on delete cascade;
alter table public.book_chefs add constraint book_chefs_book_id_fkey foreign key (book_id) references public.books(id) on delete cascade;
alter table public.book_chefs add constraint book_chefs_chef_id_fkey foreign key (chef_id) references public.chefs(id) on delete cascade;
alter table public.book_classes add constraint book_classes_book_id_fkey foreign key (book_id) references public.books(id) on delete cascade;
alter table public.book_classes add constraint book_classes_class_id_fkey foreign key (class_id) references public.classes(id) on delete restrict;
alter table public.book_collections add constraint book_collections_book_id_fkey foreign key (book_id) references public.books(id) on delete cascade;
alter table public.book_collections add constraint book_collections_collection_id_fkey foreign key (collection_id) references public.collections(id) on delete cascade;
alter table public.book_cuisines add constraint book_cuisines_book_id_fkey foreign key (book_id) references public.books(id) on delete cascade;
alter table public.book_cuisines add constraint book_cuisines_cuisine_id_fkey foreign key (cuisine_id) references public.cuisines(id) on delete restrict;
alter table public.book_images add constraint book_images_book_id_fkey foreign key (book_id) references public.books(id) on delete cascade;
alter table public.book_source_prices add constraint book_source_prices_book_id_fkey foreign key (book_id) references public.books(id) on delete cascade;
alter table public.books add constraint books_publisher_id_fkey foreign key (publisher_id) references public.publishers(id) on delete set null;
alter table public.classes add constraint classes_parent_id_fkey foreign key (parent_id) references public.classes(id) on delete restrict;
alter table public.publisher_redirects add constraint publisher_redirects_new_id_fkey foreign key (new_id) references public.publishers(id) on delete cascade;
alter table public.value_history add constraint value_history_book_id_fkey foreign key (book_id) references public.books(id) on delete cascade;

-- ── Indexes ──────────────────────────────────────────────────────────────
create index idx_authors_sort on public.authors using btree (sort_name);
create index idx_book_authors_author on public.book_authors using btree (author_id);
create index idx_book_chefs_book_id on public.book_chefs using btree (book_id);
create index idx_book_chefs_chef_id on public.book_chefs using btree (chef_id);
create index idx_book_classes_class on public.book_classes using btree (class_id);
create unique index idx_book_classes_one_primary on public.book_classes using btree (book_id) where is_primary;
create index idx_book_collections_collection on public.book_collections using btree (collection_id);
create index idx_book_cuisines_cuisine on public.book_cuisines using btree (cuisine_id);
create index idx_book_images_book_id on public.book_images using btree (book_id);
create index idx_book_source_prices_source on public.book_source_prices using btree (source);
create index idx_books_isbn_10 on public.books using btree (isbn_10);
create index idx_books_isbn_13 on public.books using btree (isbn_13);
create index idx_books_publisher on public.books using btree (publisher_id);
create index idx_books_title on public.books using btree (title);
create index idx_chefs_sort_name on public.chefs using btree (sort_name);
create index idx_classes_level on public.classes using btree (level);
create index idx_classes_parent on public.classes using btree (parent_id);
create index publisher_redirects_new_id on public.publisher_redirects using btree (new_id);
create index idx_value_history_book on public.value_history using btree (book_id);

-- ── Trigger ──────────────────────────────────────────────────────────────
create trigger books_updated_at before update on public.books
  for each row execute function public.update_updated_at();

-- ── Comments ─────────────────────────────────────────────────────────────
comment on column public.books.description_source is 'How the current description was written: ai (Claude draft saved unchanged), manual (typed or edited by the owner), catalogue (copied from Open Library, Google Books or the Library of Congress). Null for descriptions saved before 2026-12-12.';

-- ── Row-level security: on for every table, one read-only policy each ────
alter table public.authors enable row level security;
alter table public.book_authors enable row level security;
alter table public.book_chefs enable row level security;
alter table public.book_classes enable row level security;
alter table public.book_collections enable row level security;
alter table public.book_cuisines enable row level security;
alter table public.book_images enable row level security;
alter table public.book_source_prices enable row level security;
alter table public.books enable row level security;
alter table public.chefs enable row level security;
alter table public.classes enable row level security;
alter table public.collections enable row level security;
alter table public.cuisines enable row level security;
alter table public.publisher_redirects enable row level security;
alter table public.publishers enable row level security;
alter table public.value_history enable row level security;

create policy read_authors on public.authors as permissive for select to anon, authenticated using (true);
create policy read_book_authors on public.book_authors as permissive for select to anon, authenticated using (true);
create policy "public read" on public.book_chefs as permissive for select to public using (true);
create policy "public read" on public.book_classes as permissive for select to public using (true);
create policy "Public read book_collections" on public.book_collections as permissive for select to public using (true);
create policy "public read" on public.book_cuisines as permissive for select to public using (true);
create policy "public read" on public.book_images as permissive for select to public using (true);
create policy "public read" on public.book_source_prices as permissive for select to public using (true);
create policy read_books on public.books as permissive for select to anon, authenticated using (true);
create policy "public read" on public.chefs as permissive for select to public using (true);
create policy "public read" on public.classes as permissive for select to public using (true);
create policy "Public read collections" on public.collections as permissive for select to public using (true);
create policy "public read" on public.cuisines as permissive for select to public using (true);
create policy read_publisher_redirects on public.publisher_redirects as permissive for select to anon, authenticated using (true);
create policy read_publishers on public.publishers as permissive for select to anon, authenticated using (true);
create policy "Public read value_history" on public.value_history as permissive for select to public using (true);

-- ── Grants ───────────────────────────────────────────────────────────────
-- The public roles may only read. On books they read column by column, so the
-- owner-only columns (location, read_status, capture_method, metadata) stay
-- unreadable. A new public column on books needs its own grant.
revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;

grant select on
  public.authors, public.book_authors, public.book_chefs, public.book_classes,
  public.book_collections, public.book_cuisines, public.book_images,
  public.book_source_prices, public.chefs, public.classes, public.collections,
  public.cuisines, public.publisher_redirects, public.publishers, public.value_history
  to anon, authenticated;

grant select (
  art_director, condition, contributed_to_ol, country_of_origin, cover_designer,
  cover_image_url, cover_photographer, cover_thumbnail_url, created_at, description,
  description_source, designer, dimensions, edition, editor, estimated_value_usd,
  food_stylist, format, id, illustrator, is_signed, isbn_10, isbn_13, language, notes,
  open_library_id, original_language, page_count, photographer, printing_number,
  publication_year, publisher_id, signed_notes, subtitle, text_by, title, translators,
  updated_at, value_last_checked
) on public.books to anon, authenticated;

-- ── Storage: the covers bucket (public; files are written with the service role) ──
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('covers', 'covers', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
