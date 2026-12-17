# Athenaeum Deipnon

A personal cookbook library — cataloging, valuation, and browsing for a collection of about 550 cookbooks (December 2026), many of them out-of-print, non-English, or without ISBNs.

**Live:** [athenaeum-deipnon.com](https://athenaeum-deipnon.com)

Public visitors can browse the catalog read-only. Editing is restricted to the owner's account; shelf location and reading status are shown only to the owner.

---

## What it does

**Adding books**
- Scan an ISBN barcode with the phone camera → Google Books / Open Library auto-fills metadata
- Photograph the cover → OCR (Google Vision + Claude Vision) extracts title, author, publisher, year, edition, ISBN, then enriches from catalogs
- Manual entry when neither scan nor OCR is possible

**Cover imaging**
- CamScanner-style perspective correction with 4-corner drag
- Auto edge detection via Claude Vision
- Bilinear-interpolated warp + auto-levels + unsharp mask post-processing
- Uploaded to Cloudinary (Supabase Storage fallback)
- Up to 4 photos per book, one designated cover

**Discovery**
- Books browsable by author, chef, publisher, language, category (the classification tree in `classes`), named collections, and the antiquarian shelf (before 1900); by shelf location (SF / PH) for the owner only
- Table view and grid view of the collection with search across title, subtitle, author, publisher, ISBN, language, condition, format
- Sort by title, author, year, or estimated value

**Metadata enrichment**
- "Refresh from APIs" — pulls missing fields from Open Library → Google Books → Library of Congress → Claude (in that priority)
- "Refine with AI" on any book description or author/chef bio — Claude writes cataloger-tone prose from the saved text plus Open Library and Google Books (books), or Wikipedia and Open Library (authors), or Wikipedia (chefs)
- Language codes automatically normalized (`"en"` → `"English"`) across all entry paths

**Valuation**
- Auto lookup queries eBay current listings (Browse API, so asking prices, not sales) and AbeBooks, and stores the median of their figures; with neither, Claude gives an estimate (currency-aware, with local-market context for non-English books), marked "AI Estimate" wherever the value is shown
- Books without an ISBN, and signed copies, are priced only from same-year (and signed) listings on AbeBooks and eBay
- Quick-search links to eBay, AbeBooks, Amazon, Nadirkitap, Kitapyurdu, Amazon TR for manual price checking
- Currency-aware manual entry (TRY, EUR, GBP, JPY, INR, KRW, etc.) with live USD conversion
- Value history per book

**People**
- Authors and Chefs as first-class entities with bios, photos, and lists of books
- One-click "promote author to chef" — clones the author record and links all their books to the new chef
- Multi-author entry per book, with per-book chef and restaurant credits

**Auth**
- Supabase Auth (email + password); sign-up is off, and the owner is the account named by `OWNER_USER_ID`
- `proxy.js` (Next.js middleware, renamed in Next 16) refuses every non-GET API request, and the ISBN lookup (`/api/isbn/`), unless it comes from the owner's account (401 signed out, 403 any other account); the rule is `lib/write-gate.mjs`
- Edit UI and private fields are shown only to the owner

**PWA**
- Installable to iOS home screen with app icon and manifest
- Service worker registered for offline shell

---

## Stack

- **Framework:** Next.js 16 (App Router, RSC) with Turbopack
- **Runtime:** React 19
- **Database & Auth:** Supabase (PostgreSQL 17 + Auth + Storage)
- **AI:** Anthropic Claude Sonnet 4.6 for OCR interpretation, metadata enrichment, description generation, and edge detection
- **Images:** Cloudinary (with Supabase Storage fallback)
- **OCR:** Google Vision API + Claude Vision
- **Barcode scanning:** ZXing (browser)
- **Pricing sources:** eBay Browse API, AbeBooks (HTML scrape), Claude estimation
- **Hosting:** Vercel (with a weekly cron pinging Supabase to prevent free-tier auto-pause)
- **Typography:** Cormorant Garamond (serif) + DM Mono + Jost
- **Palette:** Dark parchment `#111009` background, ink `#f5f0e8` foreground, coral `#d4623a` accent

---

## Project layout

```
app/
├── page.js                            Home
├── about/                             About the library
├── collection/                        Full book list (table + grid)
├── books/[id]/                        Book detail
├── antiquarian/                       Books printed before 1900
├── authors/, chefs/, publishers/      Index + detail pages
├── genre/, language/, collections/    Browse by category, language, named shelf
├── location/                          Shelf location (owner only)
├── add/, admin/                       Add flow and admin page (owner only)
├── login/, auth/                      Sign-in and session callback
├── components/                        Shared UI (editors, page bands, grids)
├── sitemap.js, robots.js              Crawler files
└── api/
    ├── books/[id]/                    Edit + images, cover, classes, collections, cuisines,
    │                                  metadata, describe, value, private fields, read status
    ├── books/, books/batch-value/     Add a book; value several at once
    ├── authors/[id]/, authors/merge/, authors/cleanup/
    ├── chefs/, chefs/[id]/            Create + edit + describe
    ├── publishers/[id]/               Edit
    ├── classes/, collections/, cuisines/
    ├── isbn/[isbn]/                   ISBN → metadata lookup
    ├── ocr/                           Cover photo → metadata
    ├── scan-detect/                   Claude Vision edge detection
    └── ping/                          Weekly cron keep-alive
lib/
├── supabase.js, supabase-server.js, supabase-browser.js
├── books.js                           Shared queries, language + year normalizers
├── pricing.js, ebay.js                Price lookup (eBay Browse API, AbeBooks, Claude)
├── cloudinary.js                      Signed upload/delete
├── owner.mjs, use-owner.js            Who the owner is, server and browser
└── *.mjs with *.test.mjs              Small rules, each with its own cases (node lib/x.test.mjs)
proxy.js                               Session refresh + owner-only write gate
```

---

## Setup

### Requirements
- Node 24 (`engines` in package.json is `24.x`, so Vercel builds and runs on 24, the version CI tests; @zxing/library needs 24 or later)
- A Supabase project
- API keys for the services you want: Anthropic, Cloudinary, Google Vision, eBay, Google Books (optional)

### Environment variables

Create `.env.local` in the project root:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

ANTHROPIC_API_KEY=

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

GOOGLE_VISION_API_KEY=

EBAY_CLIENT_ID=
EBAY_CLIENT_SECRET=

# The owner's Supabase user id; without it nobody can edit
OWNER_USER_ID=
```

Nothing else is required at runtime — every feature degrades gracefully when its key is missing (e.g. OCR falls back from Vision + Claude → Claude-only; pricing falls back from eBay → AbeBooks → Claude estimate).

### Database

The schema is in `db/migrations/`. `20261212120000_baseline.sql` recreates the whole `public` schema (tables, keys, indexes, row-level security, policies, grants, the `covers` bucket) on an empty Supabase project; each later change is its own file, applied to the development project first and then to production. The 16 tables in `public`:

- `books` — title, subtitle, ISBN-13/10, publisher_id, year, edition and printing_number (each on a fixed list, `lib/edition.mjs`), pages, format, language, country, condition, credits (photographer, designer, illustrator, translators (a list, one name per entry), editor and others, filled from `credits`, the full list as the copyright page prints it, `lib/credits.mjs`; a copyright-page scan can fill them on the book page or on the Add form), cover_image_url, estimated_value_usd, description and description_source (`ai`, `manual`, `catalogue`; null before December 2026), signed copy fields; private to the owner: location (SF/PH), read_status
- `authors` — full_name, sort_name, bio, photo_url, nationality, birth_year, notes
- `chefs` — same shape as authors, plus specialties, death_year, restaurants
- `publishers` — name, country, city, founded/defunct years, website
- `publisher_redirects` — merged publisher ids, so old links reach the surviving publisher
- `book_authors`, `book_chefs` — many-to-many with order columns
- `classes`, `book_classes` — the classification tree (domain → field → genre → subcategory) and each book's subcategories, one marked primary
- `cuisines`, `book_cuisines` — a separate cuisine axis (not yet used)
- `collections`, `book_collections` — named shelves
- `book_images` — the owner's photos of each copy, one flagged `is_cover`
- `value_history` — every price lookup with source and timestamp
- `book_source_prices` — the latest figure from each price source per book

Row-level security is on for all 16 tables, each with one read-only policy. On `books`, the public roles are granted SELECT column by column, so the private columns (location, read_status, capture_method, metadata) stay unreadable: a new public column needs `grant select (column) on public.books to anon, authenticated`, or every page that selects it fails. Writes go through the API routes, which use the service-role key after `proxy.js` has checked that the request comes from the owner.

Replacing a book's authors or chefs and merging two authors each run as one transaction in the database (`set_book_authors`, `set_book_chefs`, `merge_authors`): if a step fails, nothing changes. Only the service role may call them.

**Development database.** A second Supabase project, `athenaeum-dev`, has the same schema. Point `.env.local` at it for local work, so `npm run dev` and scripts never write to the live catalogue; production keys stay in Vercel. It pauses after a week unused (restore it from the Supabase dashboard). The cases for the database functions, `db/tests/book_links.test.sql`, run on the development project only: paste the file into its SQL editor; each row reports one case.

To fill the development database with a copy of the live catalogue:

```
node scripts/copy-to-dev.mjs --from <env file with the production keys> --to .env.local
```

Both files need `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. The script writes only to projects on the allow-list in `lib/copy-target.mjs` (production is not on it), refuses a target that already has rows unless given `--replace`, and prints row counts only. Sign-in accounts and photo files are not copied: create a development owner in the dev project's Authentication page and put its id in `OWNER_USER_ID`. Copied photos keep their production addresses and still display. Leave the Cloudinary keys out of the development `.env.local`, so deleting a photo there never deletes a production file; new uploads go to the dev project's own storage.

### Run

```
npm install
npm run dev
```

### Tests

```
npm test
npm run lint
```

`npm test` runs every `lib/*.test.mjs`: each rule (ISBN cleaning, author filing, the write gate and others) has its own cases, including near-misses it must reject. GitHub Actions runs lint and the tests on every pull request (`.github/workflows/ci.yml`).

Deploy to Vercel with the env vars above set at project level.

---

## Design notes

- Shared queries live in `lib/books.js`; pages and API routes also query Supabase directly where a query is used once
- Server components by default; `'use client'` only where interactivity requires it (barcode scanner, form editors, cover crop tool)
- The metadata enrichment paths always merge with "fill blanks only" semantics — automatic refreshes never overwrite fields you've manually set
- The BookEditor form re-syncs from the latest book data every time you open it, so background lookups (Auto Lookup, Refresh from APIs) can't be accidentally wiped by a stale save
- All AI prompts are tuned for cookbook-library cataloger tone: factual, no marketing language, cautious inference over fabrication

---

## License

Personal project — no license granted for reuse. If you're interested in a particular piece (the scanner, the pricing aggregator, the OCR-plus-enrichment pattern), open an issue.
