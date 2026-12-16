import PageShell from '@/app/components/PageShell'
import PageBand from '@/app/components/PageBand'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { cldThumb } from '@/lib/cloudinary-url.mjs'
import { canonical } from '@/lib/seo.mjs'
import { isOwnPhoto } from '@/lib/own-photo.mjs'
import { readList } from '@/lib/read-result.mjs'
import { readAll } from '@/lib/read-all.mjs'

export const revalidate = 3600

export const metadata = {
  alternates: { canonical: canonical("/about") },
  title: 'About',
  description: 'About the library, how the catalog is built, and how to reach the curator.',
}

// The books named in "The library", in the order the sentence names them.
// A book that is later removed from the catalog simply drops out of the row.
const SPECIMENS = [
  { id: '686772ec-f945-4b71-888b-97dc4e7523d6', caption: 'Athenaeus, 1556' },
  { id: 'db7b25db-e8ee-41b1-87cd-a3cda3e219e2', caption: 'Pasteur, 1873' },
  { id: 'df771d00-c9e1-44ce-b481-04d52574b103', caption: 'Escoffier, 1945' },
  { id: '46d81ad0-6433-423d-bf87-6c42447d4294', caption: 'Baghdad, 13th c.' },
  { id: 'cbadc510-f293-4e0a-ab4f-c58078ae1984', caption: 'Junior League, 1930' },
]
// The two early editions of the Deipnosophistae, shown beside "The name".
const NAMESAKES = [
  { id: '686772ec-f945-4b71-888b-97dc4e7523d6', caption: 'Latin edition, 1556' },
  { id: 'c6f8ddfd-2e65-4b6b-8893-b07c9a9b106b', caption: 'Edition of 1657' },
]
const DECADE = /^\d{4}s$/
const ANTIQUARIAN_LAST_YEAR = 1899

// Classifications can pass PostgREST's 1000-row page, so read them in pages
// (lib/read-all.mjs), ordered on the key so no row repeats or goes missing between pages.
async function bookClasses() {
  return readList(await readAll(() => supabase.from('book_classes').select('book_id, class_id, is_primary')
    .order('book_id').order('class_id')), 'category links')
}

export default async function AboutPage() {
  const [booksResult, classesResult, filings, collectionsResult] = await Promise.all([
    readAll(() => supabase.from('books').select('id, title, language, publication_year, cover_image_url, estimated_value_usd').order('id')),
    supabase.from('classes').select('id, name, level, parent_id, sort_order').order('sort_order'),
    bookClasses(),
    supabase.from('collections').select('id, name'),
  ])
  const all = readList(booksResult, 'books')
  const classes = readList(classesResult, 'categories')
  const collections = readList(collectionsResult, 'collections')
  const primaries = filings.filter(r => r.is_primary)
  const byId = new Map(all.map(b => [b.id, b]))
  const languages = new Set(all.map(b => b.language).filter(Boolean)).size
  const years = all.map(b => b.publication_year).filter(Boolean)
  const oldest = years.length ? Math.min(...years) : null
  // Oldest first, so the band opens on the antiquarian title pages, then the most valuable.
  const covers = all.filter(b => b.cover_image_url)
    .sort((x, y) => (x.publication_year ?? 9999) - (y.publication_year ?? 9999))
    .slice(0, 8)
    .concat(all.filter(b => b.cover_image_url)
      .sort((x, y) => (Number(y.estimated_value_usd) || 0) - (Number(x.estimated_value_usd) || 0)).slice(0, 40))
    .map(b => b.cover_image_url)

  const pick = list => list.map(s => ({ ...s, book: byId.get(s.id) })).filter(s => s.book)
  const specimens = pick(SPECIMENS)
  const namesakes = pick(NAMESAKES)

  // Shelves through time: one bar per decade that has books; a gap mark where decades are empty.
  const perDecade = new Map()
  for (const y of years) { const d = Math.floor(y / 10) * 10; perDecade.set(d, (perDecade.get(d) ?? 0) + 1) }
  const decadeLink = new Map((collections ?? []).filter(c => DECADE.test(c.name)).map(c => [parseInt(c.name, 10), c.id]))
  const decades = [...perDecade.keys()].sort((a, b) => a - b)
  const maxPerDecade = Math.max(1, ...perDecade.values())
  const timeline = []
  decades.forEach((d, i) => {
    if (i > 0 && d - decades[i - 1] > 10) timeline.push({ gap: true, key: `gap-${d}` })
    const href = decadeLink.has(d) ? `/collections/${decadeLink.get(d)}`
      : d + 9 <= ANTIQUARIAN_LAST_YEAR ? '/antiquarian' : null
    timeline.push({ key: d, decade: d, count: perDecade.get(d), href })
  })
  const undated = all.length - years.length

  // The classification tree: genres with the number of books whose primary falls in them.
  const clsById = new Map((classes ?? []).map(c => [c.id, c]))
  const genreOf = id => { let c = clsById.get(id); while (c && c.level !== 'genre') c = clsById.get(c.parent_id); return c?.id }
  const perGenre = new Map()
  for (const r of primaries) {
    const g = genreOf(r.class_id)
    if (g) (perGenre.get(g) ?? perGenre.set(g, new Set()).get(g)).add(r.book_id)
  }
  const genres = (classes ?? []).filter(c => c.level === 'genre').map(g => ({ ...g, count: perGenre.get(g.id)?.size ?? 0 }))
  const subCount = (classes ?? []).filter(c => c.level === 'subcategory').length
  // Same figures as the Categories page: a genre is in use when a book's main
  // subcategory falls in it; a subcategory when any book is filed under it.
  const genresInUse = genres.filter(g => g.count > 0).length
  const filedUnder = new Set(filings.map(r => r.class_id))
  const subsInUse = (classes ?? []).filter(c => c.level === 'subcategory' && filedUnder.has(c.id)).length

  // Covers: photographs on the site's own storage, catalogue images, or none yet.
  const photographed = all.filter(b => isOwnPhoto(b.cover_image_url)).length
  const noCover = all.filter(b => !b.cover_image_url).length
  const catalogueCovers = all.length - photographed - noCover

  const Cover = ({ book, caption }) => (
    <Link href={`/books/${book.id}`} className="spec" title={book.title}>
      <div className="spec-cover" style={book.cover_image_url ? { backgroundImage: `url(${cldThumb(book.cover_image_url, 240)})` } : undefined} />
      <div className="spec-caption">{caption}</div>
    </Link>
  )

  return (
    <PageShell active="/about">
      <style>{`
        .about-body { display: grid; grid-template-columns: 230px minmax(0, 1fr); }
        .about-toc { position: sticky; top: 64px; align-self: start; display: flex; flex-direction: column; gap: .9rem;
          padding: 3.5rem 1.5rem 3rem 5rem; }
        .about-toc a {
          font-family: var(--mono); font-size: var(--text-min);
          letter-spacing: 0.12em; text-transform: uppercase;
          color: var(--muted); text-decoration: none;
          transition: color 0.15s;
        }
        .about-toc a span { color: var(--rule); margin-right: .6rem; }
        .about-toc a:hover { color: var(--coral); }
        .about-main { border-left: 1px solid var(--rule); min-width: 0; }

        .about-section {
          padding: 3.5rem 5rem 3.5rem 3.5rem;
          border-bottom: 1px solid var(--rule);
          animation: fadeUp 0.5s ease both;
          scroll-margin-top: 64px;
        }
        .about-section h2 {
          font-family: var(--serif);
          font-size: 1.9rem; font-weight: 300;
          color: var(--ink); margin: 0 0 1rem;
        }
        .about-section .kicker {
          font-family: var(--mono); font-size: var(--text-min);
          letter-spacing: 0.14em; text-transform: uppercase;
          color: var(--coral); margin-bottom: 0.5rem;
        }
        .about-section p {
          font-family: var(--serif); font-size: 1rem;
          line-height: 1.75; color: var(--muted);
          max-width: 72ch; margin: 0 0 1.1rem;
        }
        .about-section p strong { color: var(--ink); font-weight: 500; }
        .about-section ul {
          font-family: var(--serif); font-size: 0.98rem;
          line-height: 1.75; color: var(--muted);
          max-width: 72ch; padding-left: 1.2rem; margin: 0 0 1.1rem;
        }
        .about-section li { margin-bottom: 0.5rem; }
        .about-section li strong { color: var(--ink); font-weight: 500; }
        .about-section a.inline {
          color: var(--coral); text-decoration: none;
          border-bottom: 1px dotted var(--coral);
        }
        .about-section a.inline:hover { color: var(--ink); border-bottom-color: var(--ink); }

        /* Covers of the books a paragraph names */
        .specs { display: flex; gap: 1.1rem; margin: 1.6rem 0 1.8rem; overflow-x: auto; padding-bottom: .4rem;
          scrollbar-width: thin; scrollbar-color: var(--rule) transparent; }
        .spec { flex: 0 0 104px; text-decoration: none; color: inherit; }
        .spec-cover { aspect-ratio: 2 / 3; border-radius: 2px; background: var(--warm-mid) center / cover no-repeat;
          box-shadow: 0 10px 22px rgba(0,0,0,.45); transition: transform .2s; }
        .spec:hover .spec-cover { transform: translateY(-4px); }
        .spec-caption { font-family: var(--mono); font-size: var(--text-min); letter-spacing: .08em; color: var(--muted);
          margin-top: .55rem; line-height: 1.4; transition: color .15s; }
        .spec:hover .spec-caption { color: var(--coral); }

        /* The name */
        .name-grid { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 3rem; align-items: start; }
        .name-grid .specs { margin: .4rem 0 0; }
        .name-grid .spec { flex-basis: 128px; }
        .quote { margin: 1.6rem 0 1.2rem; padding: .2rem 0 .2rem 1.4rem; border-left: 1px solid var(--coral); max-width: 64ch; }
        .quote p { font-style: italic; color: var(--ink); margin: 0 0 .6rem; }
        .quote cite { font-family: var(--mono); font-style: normal; font-size: var(--text-min); letter-spacing: .1em; color: var(--muted); }

        /* Shelves through time */
        .tl { margin: 2rem 0 .6rem; overflow-x: auto; padding-bottom: .4rem; scrollbar-width: thin;
          scrollbar-color: var(--rule) transparent; }
        .tl-row { display: flex; align-items: flex-end; gap: 6px; height: 170px; min-width: max-content; }
        .tl-col { width: 44px; display: flex; flex-direction: column; align-items: center; justify-content: flex-end;
          height: 100%; text-decoration: none; color: inherit; }
        .tl-count { font-family: var(--mono); font-size: var(--text-min); color: var(--muted); margin-bottom: .3rem; transition: color .15s; }
        .tl-bar { width: 100%; background: var(--coral); opacity: .55; border-radius: 1px 1px 0 0; transition: opacity .15s; }
        .tl-col.antique .tl-bar { background: #b9ad98; }
        a.tl-col:hover .tl-bar { opacity: 1; }
        a.tl-col:hover .tl-count { color: var(--coral); }
        .tl-gap { width: 26px; align-self: flex-end; text-align: center; font-family: var(--serif); color: var(--rule);
          padding-bottom: .1rem; }
        .tl-axis { display: flex; gap: 6px; min-width: max-content; border-top: 1px solid var(--rule); padding-top: .45rem; }
        .tl-axis span { width: 44px; text-align: center; font-family: var(--mono); font-size: var(--text-min); letter-spacing: .04em;
          color: var(--muted); }
        .tl-axis span.gap { width: 26px; }
        .tl-note { font-family: var(--mono); font-size: var(--text-min); letter-spacing: .08em; color: var(--muted); }

        /* Classification tree */
        .tree { margin: 1.4rem 0 1.8rem; font-family: var(--serif); }
        .tree-root { font-size: 1.05rem; color: var(--ink); }
        .tree-root small { font-family: var(--mono); font-size: var(--text-min); letter-spacing: .12em; text-transform: uppercase;
          color: var(--muted); margin-left: .6rem; }
        .tree-level { margin-left: .55rem; padding-left: 1.2rem; border-left: 1px solid var(--rule); }
        .tree-level > .tree-root { padding-top: .7rem; }
        .tree-genres { list-style: none; padding: .4rem 0 0 !important; margin: 0 !important; }
        .tree-genres li { position: relative; margin: 0 !important; padding: .32rem 0; }
        .tree-genres li::before { content: ''; position: absolute; left: -1.2rem; top: 1rem; width: .9rem; border-top: 1px solid var(--rule); }
        .tree-genres a { color: var(--ink); text-decoration: none; font-size: 1rem; transition: color .15s; }
        .tree-genres a:hover { color: var(--coral); }
        .tree-genres span { font-family: var(--mono); font-size: var(--text-min); color: var(--muted); margin-left: .5rem; }
        .tree-genres li.empty a { color: var(--muted); }

        .contact-card {
          border: 1px solid var(--rule);
          padding: 2rem 2.5rem;
          margin-top: 1.5rem; max-width: 480px;
          background: var(--warm-mid);
        }
        .contact-label {
          font-family: var(--mono); font-size: var(--text-min);
          letter-spacing: 0.14em; text-transform: uppercase;
          color: var(--muted); margin-bottom: 0.5rem;
        }
        .contact-value {
          font-family: var(--serif); font-size: 1.3rem;
          font-style: italic; color: var(--coral);
        }
        .contact-value a { color: var(--coral); text-decoration: none; }
        .contact-value a:hover { color: var(--ink); }

        @media (max-width: 1100px) {
          .about-body { display: block; }
          .about-toc { position: static; flex-direction: row; flex-wrap: wrap; gap: 1rem 2rem;
            padding: 1.5rem 5rem; border-bottom: 1px solid var(--rule); }
          .about-main { border-left: none; }
          .about-section { padding: 3.5rem 5rem; }
          .name-grid { grid-template-columns: 1fr; gap: 0; }
        }
        @media (max-width: 768px) {
          .about-toc, .about-section { padding-left: 1.25rem; padding-right: 1.25rem; }
          .about-toc { gap: .8rem 1.4rem; }
          .spec { flex-basis: 92px; }
          .name-grid .spec { flex-basis: 112px; }
        }
      `}</style>

      <PageBand
        eyebrow="About"
        title={<>A personal catalog of <em>cookbooks</em></>}
        subtitle="One collector’s library of culinary literature — from modern chef monographs to translations of medieval Arabic gastronomy — kept online so it can be browsed, searched, and studied."
        stats={[
          { value: all.length, label: 'Books' },
          { value: languages, label: 'Languages' },
          ...(oldest ? [{ value: oldest, label: 'Oldest volume' }] : []),
          { value: photographed, label: 'Covers photographed' },
        ]}
        images={covers}
      />

      <div className="about-body">
        <nav className="about-toc" aria-label="On this page">
          <a href="#about"><span>1</span>The library</a>
          <a href="#name"><span>2</span>The name</a>
          <a href="#collection"><span>3</span>The collection</a>
          <a href="#methodology"><span>4</span>Sources &amp; methodology</a>
          <a href="#terms"><span>5</span>Terms &amp; ownership</a>
          <a href="#contact"><span>6</span>Contact</a>
        </nav>

        <div className="about-main">
          <section id="about" className="about-section">
            <div className="kicker">§ 1</div>
            <h2>The library</h2>
            {/* TODO: personal intro paragraph — first-person, a few sentences on who you are and why you started the collection */}
            <p>
              The library grew slowly, one shelf at a time, over years of travel, bookshop
              browsing, and correspondence with other collectors. Its subject is
              <strong> culinary literature</strong> in the widest sense: not only recipe
              books, but the philosophy, history, memoirs, technical manuals, and
              periodicals that surround them. Titles arrive in many languages and from
              many centuries: a 1556 Latin edition of Athenaeus&rsquo;s
              <em> Deipnosophistae</em> sits alongside Pasteur&rsquo;s
              <em> Études sur le vin</em> of 1873, a 1945 printing of
              <em> The Escoffier Cook Book</em>, a translation of the thirteenth-century
              <em> Baghdad Cookery Book</em>, and <em>The Junior League Recipe Book</em>,
              privately printed in Los Angeles in 1930 — one of the earliest cookbooks
              published by the Junior League.
            </p>
            {specimens.length > 0 && (
              <div className="specs">
                {specimens.map(s => <Cover key={s.id} book={s.book} caption={s.caption} />)}
              </div>
            )}
            <p>
              The site exists to make the collection legible — to me first, and then to
              anyone else who might find something useful in seeing it laid out.
            </p>
          </section>

          <section id="name" className="about-section">
            <div className="kicker">§ 2</div>
            <h2>The name</h2>
            <div className="name-grid">
              <div>
                <p>
                  <strong>Athenaeus of Naucratis</strong>, a Greek writer from Egypt, composed
                  the <em>Deipnosophistae</em> around the year 200 — fifteen books, as it
                  survives, set at a long dinner in Rome, where the guests talk about food,
                  wine, cooks and the manners of the table, quoting earlier authors as they
                  go. Many of those authors are otherwise lost, and the
                  <em> Deipnosophistae</em> is where their words survive, among them the
                  fragments of Archestratus, an early gastronomic poet.
                </p>
                <blockquote className="quote">
                  <p>
                    &ldquo;Athenaeus is the father of this book, which he addresses to Timocrates.
                    The Sophist at Dinner is its title, and the subject is a banquet given by a
                    wealthy Roman named Larensis, who has summoned as guests the men of his time
                    most learned in their several branches of knowledge.&rdquo;
                  </p>
                  <cite>Deipnosophistae, Book I · tr. C. B. Gulick, 1927</cite>
                </blockquote>
                <p>
                  <em>Athenaeum</em> comes from the Greek <em>Athēnaion</em>, a sanctuary of
                  Athena, goddess of wisdom. In Rome the emperor Hadrian gave the name to a
                  school where poets, orators and scholars read their work aloud, and ever
                  since it has meant a place of learning — a library, a reading room, a
                  society of readers. It is also the same word as Athenaeus&rsquo;s own
                  name, <em>Athēnaios</em>, &ldquo;of Athena&rdquo;.
                </p>
                <p>
                  <em>Deipnon</em> is Greek for the dinner, the main meal of the day, and the
                  first half of the title <em>Deipno-sophistai</em>, the sophists at dinner.
                  Put together, <em>Athenaeum Deipnon</em> reads as the athenaeum of the
                  dinner: a place of learning whose subject is the table, named after the
                  book that gathered so much of what the ancient world wrote about it.
                </p>
              </div>
              {namesakes.length > 0 && (
                <div className="specs">
                  {namesakes.map(s => <Cover key={s.id} book={s.book} caption={s.caption} />)}
                </div>
              )}
            </div>
          </section>

          <section id="collection" className="about-section">
            <div className="kicker">§ 3</div>
            <h2>The collection</h2>
            <p>
              Every book listed here is a <strong>physical copy in my possession</strong>,
              personally purchased and personally owned. Nothing is aspirational or a
              wishlist; nothing is for sale.
            </p>
            <p>
              Most cover images are <strong>scans and photographs of the actual copies</strong>
              on my shelves: {photographed} of the {all.length} books so far. Where one of
              those covers has visible wear, that&rsquo;s the wear on my book. Where a
              jacket is missing, mine is missing too. {catalogueCovers > 0 && <>The
              other {catalogueCovers} books show a catalogue image from Open Library or
              Google Books until I photograph them{noCover > 0 ? `, and ${noCover} have no cover image yet` : ''}.</>}
            </p>

            <div className="tl" role="img" aria-label="Number of books by decade of publication">
              <div className="tl-row">
                {timeline.map(t => t.gap ? (
                  <div key={t.key} className="tl-gap" aria-hidden="true">⋯</div>
                ) : (() => {
                  const inner = (
                    <>
                      <span className="tl-count">{t.count}</span>
                      <span className="tl-bar" style={{ height: `${Math.max(3, Math.round((t.count / maxPerDecade) * 130))}px` }} />
                    </>
                  )
                  const cls = `tl-col${t.decade <= ANTIQUARIAN_LAST_YEAR ? ' antique' : ''}`
                  return t.href
                    ? <Link key={t.key} href={t.href} className={cls} title={`${t.decade}s: ${t.count} book${t.count === 1 ? '' : 's'}`}>{inner}</Link>
                    : <div key={t.key} className={cls}>{inner}</div>
                })())}
              </div>
              <div className="tl-axis" aria-hidden="true">
                {timeline.map(t => t.gap
                  ? <span key={t.key} className="gap" />
                  : <span key={t.key}>{t.decade}s</span>)}
              </div>
            </div>
            <p className="tl-note">
              Books by the decade they were published{undated > 0 ? ` · ${undated} without a recorded year` : ''}.
            </p>
          </section>

          <section id="methodology" className="about-section">
            <div className="kicker">§ 4</div>
            <h2>Sources &amp; methodology</h2>
            <p>
              Metadata for each book is a mix of what I&rsquo;ve entered by hand, what
              public catalogs return by ISBN, and what large-language-model APIs
              produce when I ask them to fill gaps. It is not authoritative.
            </p>
            <p>
              <strong>Classification.</strong> Books are organised by the
              <strong> Qualitative Classification Model for Culinary Literature</strong>,
              a framework from a separate project I&rsquo;m developing: {genres.length} genres
              under culinary literature, divided into {subCount} subcategories, of which
              {' '}{genresInUse} genres and {subsInUse} subcategories hold books so far. A
              book&rsquo;s subcategory follows its organizing principle — what the book
              is structured around — rather than its audience or purpose. Where a book
              genuinely sits at an intersection — a chef monograph that also documents a
              regional cuisine, say — it carries a second subcategory, with one marked
              as the primary. Most assignments were first proposed by
              <em> Anthropic&rsquo;s Claude</em> applying the framework&rsquo;s rules,
              then reviewed by me.
            </p>
            <div className="tree">
              <div className="tree-root">Gastronomy</div>
              <div className="tree-level">
                <div className="tree-root">Culinary Literature<small>{genres.length} genres · books by main subcategory</small></div>
                <ul className="tree-genres">
                  {genres.map(g => (
                    <li key={g.id} className={g.count ? '' : 'empty'}>
                      <Link href={`/genre/${g.id}`}>{g.name}</Link><span>{g.count}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <ul>
              <li>
                <strong>Market values</strong> are looked up on demand from current
                listings on <em>eBay</em> and <em>AbeBooks</em> — asking prices, not
                completed sales. The site records what each source reports and displays
                the median. Books without an ISBN are priced only from copies printed in
                the same year, so a first printing is not priced as a later reprint.
                Where no copy is found, Claude gives an estimate, labelled
                <em> AI Estimate</em> on the book and in the list of books, and noted in any
                total that includes one. Prices are snapshots, not appraisals, and can move
                sharply with a single new listing.
              </li>
              <li>
                <strong>Book descriptions</strong> are mostly drafted by <a className="inline" href="https://www.anthropic.com/claude" target="_blank" rel="noopener noreferrer">Anthropic&rsquo;s Claude</a> (currently
                the Sonnet family) from the title, author and publisher I supply, together
                with any description Open Library and Google Books hold for the book. Where
                a book had no description, a catalogue refresh sometimes filled one in
                directly from Open Library, Google Books or the Library of Congress, and
                that text is the publisher&rsquo;s or cataloguer&rsquo;s own. Since December 2026 a
                description saved as Claude drafted it is marked <em>AI-generated</em>; those
                saved earlier are not marked. They may contain factual errors: treat them as
                summaries to prompt further reading, not as citations.
              </li>
              <li>
                <strong>OCR</strong> from cover photographs is performed with
                <em> Google Cloud Vision</em>; parsing that OCR into structured
                metadata (title, author, publisher) is done by Claude.
              </li>
              <li>
                <strong>Author and chef biographies</strong> are drafted by Claude from the
                Wikipedia summary of the person, where one exists, and for authors also
                from Open Library. Author, chef and publisher pages show only what is stored
                here; nothing is fetched from Wikipedia when you open them.
              </li>
            </ul>
            <p>
              No page on this site carries advertising, affiliate links, or commercial
              intent of any kind.
            </p>
          </section>

          <section id="terms" className="about-section">
            <div className="kicker">§ 5</div>
            <h2>Terms &amp; ownership</h2>
            <p>
              The catalog itself — the choice of books, how they are described and
              organised, the writing on this page — is my own work and is offered here
              for reading; book descriptions are drafted as set out in §&nbsp;4, and some
              quote the publisher. Please
              don&rsquo;t re-publish it wholesale or scrape it for commercial datasets;
              if you&rsquo;d like to reference a specific entry or use a description or
              cover image, ask me first.
            </p>
            <p>
              <strong>Copyrighted material.</strong> Book titles, author names, and
              publisher names are used descriptively for cataloging purposes only.
              Photographed covers are of physical copies I own, and catalogue covers come
              from Open Library or Google Books; both are shown in a bibliographic context,
              and copyright in the underlying jacket art remains with the original
              publisher and designer. If you hold rights in a specific
              image and would prefer it not appear here, write to me and I&rsquo;ll take
              it down.
            </p>
            <p>
              <strong>Accuracy.</strong> Descriptions, values, and metadata may be
              incomplete or wrong. Nothing on this site should be taken as investment,
              appraisal, or scholarly advice.
            </p>
            <p>
              <strong>Privacy.</strong> The site sets no advertising cookies and
              collects no personal data from visitors. Page visits are counted
              anonymously with Vercel Web Analytics, which uses no cookies. Images load
              from outside services, so your browser contacts them as you browse:
              photographs from Cloudinary and Supabase Storage, catalogue covers from
              Open Library and Google Books. Fonts are served by this site. Sign-in is
              restricted to me as the curator.
            </p>
          </section>

          <section id="contact" className="about-section">
            <div className="kicker">§ 6</div>
            <h2>Contact</h2>
            <p>
              For questions, corrections, takedown requests, or a note about a book
              you think belongs here — write to:
            </p>
            <div className="contact-card">
              <div className="contact-label">Curator</div>
              <div className="contact-value">
                <a href="mailto:contact@athenaeum-deipnon.com">contact@athenaeum-deipnon.com</a>
              </div>
            </div>
          </section>
        </div>
      </div>
    </PageShell>
  )
}
