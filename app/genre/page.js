import { supabase } from '@/lib/supabase'
import PageShell from '@/app/components/PageShell'
import PageBand from '@/app/components/PageBand'
import { cldThumb } from '@/lib/cloudinary-url.mjs'
import Link from 'next/link'

export const revalidate = 3600

const SHELF_COVERS = 10

// book_classes grows past PostgREST's default page of 1000 rows, so read it in pages.
async function allBookClasses() {
  const rows = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('book_classes')
      .select('class_id, is_primary, books(id, title, cover_image_url, estimated_value_usd, publication_year)')
      .range(from, from + 999)
    if (error) return { data: rows, error }
    rows.push(...(data ?? []))
    if (!data || data.length < 1000) return { data: rows, error: null }
  }
}

export default async function CategoryPage() {
  const [{ data: classes, error: e1 }, { data: links, error: e2 }] = await Promise.all([
    supabase.from('classes').select('id, name, level, parent_id, description, sort_order').order('sort_order'),
    allBookClasses(),
  ])
  const error = e1 || e2
  if (error) return <p style={{ padding: '2rem', color: 'red' }}>Error: {error.message}</p>

  const byId = new Map(classes.map(c => [c.id, c]))
  const genreOf = id => {
    let c = byId.get(id)
    while (c && c.level !== 'genre') c = byId.get(c.parent_id)
    return c?.id
  }
  const byValue = (x, y) => (Number(y.estimated_value_usd) || 0) - (Number(x.estimated_value_usd) || 0)
    || (y.publication_year || 0) - (x.publication_year || 0)

  // A book sits on the shelf of its primary subcategory's genre, once.
  // A subcategory counts every book filed under it, first or second.
  const shelf = new Map()      // genre id -> Map(book id -> book)
  const inSub = new Map()      // class id -> Set(book id)
  for (const l of links) {
    if (!l.books) continue
    ;(inSub.get(l.class_id) ?? inSub.set(l.class_id, new Set()).get(l.class_id)).add(l.books.id)
    if (!l.is_primary) continue
    const g = genreOf(l.class_id)
    if (!g) continue
    ;(shelf.get(g) ?? shelf.set(g, new Map()).get(g)).set(l.books.id, l.books)
  }

  const genres = classes.filter(c => c.level === 'genre').map(g => {
    const books = [...(shelf.get(g.id)?.values() ?? [])].sort(byValue)
    const subs = classes
      .filter(s => s.parent_id === g.id)
      .map(s => ({ ...s, count: inSub.get(s.id)?.size ?? 0 }))
      .filter(s => s.count > 0)
    return { ...g, books, subs }
  })
  const filled = genres.filter(g => g.books.length > 0)
  const empty = genres.filter(g => g.books.length === 0)

  const classified = new Set(links.filter(l => l.is_primary && l.books).map(l => l.books.id)).size
  const withSecond = new Set(links.filter(l => !l.is_primary && l.books).map(l => l.books.id)).size
  const subsInUse = classes.filter(c => c.level === 'subcategory' && inSub.has(c.id)).length

  // Band mosaic: the most valuable covers, taken round-robin across genres so every shelf shows.
  const covers = []
  for (let i = 0; covers.length < 60 && i < 60; i++) {
    for (const g of filled) {
      const b = g.books.filter(b => b.cover_image_url)[i]
      if (b) covers.push(b.cover_image_url)
    }
  }

  return (
    <PageShell active="/genre">
      <style>{`
        .shelves { padding: 1rem 0 3rem; }
        .shelves-note { font-family: var(--mono); font-size: .6rem; letter-spacing: .1em; color: var(--muted);
          padding: 1.6rem 5rem 0; }
        .shelf { padding: 2.6rem 5rem 2.4rem; border-bottom: 1px solid var(--rule); animation: fadeUp .5s ease both; }
        .shelf-head { display: grid; grid-template-columns: 1fr auto; gap: 2rem; align-items: baseline; }
        .shelf-name { font-family: var(--serif); font-weight: 300; font-size: clamp(1.7rem, 2.6vw, 2.3rem); line-height: 1.05;
          color: var(--ink); text-decoration: none; transition: color .15s; }
        .shelf-name:hover { color: var(--coral); }
        .shelf-count { font-family: var(--mono); font-size: .65rem; letter-spacing: .1em; color: var(--muted); white-space: nowrap; }
        .shelf-count b { font-family: var(--serif); font-weight: 300; font-size: 1.6rem; color: var(--coral); letter-spacing: 0;
          margin-right: .4rem; }
        .shelf-desc { font-family: var(--serif); font-style: italic; font-size: .98rem; line-height: 1.55; color: var(--muted);
          max-width: 70ch; margin-top: .6rem; }

        .shelf-row { display: flex; gap: 1.1rem; margin-top: 1.6rem; overflow-x: auto; padding-bottom: .6rem;
          scrollbar-width: thin; scrollbar-color: var(--rule) transparent; }
        .shelf-book { flex: 0 0 112px; text-decoration: none; color: inherit; }
        .shelf-cover { aspect-ratio: 2 / 3; border-radius: 2px; background: var(--warm-mid) center / cover no-repeat;
          box-shadow: 0 10px 22px rgba(0,0,0,.45); transition: transform .2s; display: flex; align-items: flex-end;
          padding: .6rem; font-family: var(--serif); font-size: .8rem; line-height: 1.2; color: var(--ink); overflow: hidden; }
        .shelf-book:hover .shelf-cover { transform: translateY(-4px); }
        .shelf-title { font-family: var(--serif); font-size: .78rem; line-height: 1.25; color: var(--muted); margin-top: .55rem;
          display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; transition: color .15s; }
        .shelf-book:hover .shelf-title { color: var(--ink); }
        .shelf-more { flex: 0 0 112px; aspect-ratio: 2 / 3; border: 1px solid var(--rule); border-radius: 2px;
          display: flex; align-items: center; justify-content: center; text-align: center; padding: .8rem;
          font-family: var(--mono); font-size: .6rem; letter-spacing: .12em; text-transform: uppercase; color: var(--muted);
          text-decoration: none; transition: color .15s, border-color .15s; }
        .shelf-more:hover { color: var(--coral); border-color: var(--coral); }

        .shelf-subs { display: flex; flex-wrap: wrap; gap: .5rem 1.6rem; margin-top: 1.4rem; padding-top: 1.1rem;
          border-top: 1px solid var(--rule); }
        .shelf-sub { font-family: var(--serif); font-size: .92rem; color: var(--ink); text-decoration: none; transition: color .15s; }
        .shelf-sub span { font-family: var(--mono); font-size: .6rem; color: var(--muted); margin-left: .35rem; }
        .shelf-sub:hover { color: var(--coral); }

        .shelves-empty { padding: 1.8rem 5rem 0; font-family: var(--serif); font-style: italic; font-size: .95rem; color: var(--muted); }
        .shelves-empty a { color: var(--muted); }
        .shelves-empty a:hover { color: var(--coral); }

        @media (max-width: 900px) {
          .shelves-note, .shelf, .shelves-empty { padding-left: 1.25rem; padding-right: 1.25rem; }
          .shelf { padding-top: 2rem; padding-bottom: 1.8rem; }
          .shelf-head { grid-template-columns: 1fr; gap: .3rem; }
          .shelf-book, .shelf-more { flex-basis: 92px; }
        }
      `}</style>

      <PageBand
        eyebrow="Browse by"
        title={<>The <em>Categories</em></>}
        subtitle="What kind of book each one is, and what it is organized around."
        meta={`${filled.length} genres · ${subsInUse} subcategories · ${classified} books`}
        images={covers}
      />

      <div className="shelves">
        <p className="shelves-note">
          Each book stands on one shelf, by its main subcategory. {withSecond} books also carry a second subcategory,
          and are counted under both.
        </p>

        {filled.map(g => (
          <section className="shelf" key={g.id}>
            <div className="shelf-head">
              <Link href={`/genre/${g.id}`} className="shelf-name">{g.name}</Link>
              <div className="shelf-count"><b>{g.books.length}</b>book{g.books.length === 1 ? '' : 's'}</div>
            </div>
            {g.description && <p className="shelf-desc">{g.description}</p>}

            <div className="shelf-row">
              {g.books.slice(0, SHELF_COVERS).map(b => (
                <Link key={b.id} href={`/books/${b.id}`} className="shelf-book" title={b.title}>
                  <div className="shelf-cover"
                    style={b.cover_image_url ? { backgroundImage: `url(${cldThumb(b.cover_image_url, 240)})` } : undefined}>
                    {!b.cover_image_url && b.title}
                  </div>
                  <div className="shelf-title">{b.title}</div>
                </Link>
              ))}
              {g.books.length > SHELF_COVERS && (
                <Link href={`/genre/${g.id}`} className="shelf-more">All {g.books.length} →</Link>
              )}
            </div>

            {g.subs.length > 0 && (
              <nav className="shelf-subs" aria-label={`${g.name} subcategories`}>
                {g.subs.map(s => (
                  <Link key={s.id} href={`/genre/${s.id}`} className="shelf-sub">{s.name}<span>{s.count}</span></Link>
                ))}
              </nav>
            )}
          </section>
        ))}

        {empty.length > 0 && (
          <p className="shelves-empty">
            Not yet on the shelves: {empty.map((g, i) => (
              <span key={g.id}>{i > 0 && ', '}<Link href={`/genre/${g.id}`}>{g.name}</Link></span>
            ))}.
          </p>
        )}
      </div>
    </PageShell>
  )
}
