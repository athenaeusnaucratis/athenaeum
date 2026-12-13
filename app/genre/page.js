import { supabase } from '@/lib/supabase'
import PageShell from '@/app/components/PageShell'
import PageBand from '@/app/components/PageBand'
import CoverShelf, { SHELF_CSS } from '@/app/components/CoverShelf'
import Link from 'next/link'
import { canonical } from '@/lib/seo.mjs'

export const metadata = {
  title: "The Categories",
  description: "What kind of book each one is, and what it is organized around.",
  alternates: { canonical: canonical("/genre") },
}

export const revalidate = 3600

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
  const subTotal = classes.filter(c => c.level === 'subcategory').length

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
        .shelves-note { font-family: var(--mono); font-size: var(--text-min); letter-spacing: .1em; color: var(--muted);
          padding: 1.6rem 5rem 0; }
        ${SHELF_CSS}

        .shelf-subs { display: flex; flex-wrap: wrap; gap: .5rem 1.6rem; margin-top: 1.4rem; padding-top: 1.1rem;
          border-top: 1px solid var(--rule); }
        .shelf-sub { font-family: var(--serif); font-size: .92rem; color: var(--ink); text-decoration: none; transition: color .15s; }
        .shelf-sub span { font-family: var(--mono); font-size: var(--text-min); color: var(--muted); margin-left: .35rem; }
        .shelf-sub:hover { color: var(--coral); }

        .shelves-empty { padding: 1.8rem 5rem 0; font-family: var(--serif); font-style: italic; font-size: .95rem; color: var(--muted); }
        .shelves-empty a { color: var(--muted); }
        .shelves-empty a:hover { color: var(--coral); }

        @media (max-width: 900px) {
          .shelves-note, .shelves-empty { padding-left: 1.25rem; padding-right: 1.25rem; }
        }
      `}</style>

      <PageBand
        eyebrow="Browse by"
        title={<>The <em>Categories</em></>}
        subtitle="What kind of book each one is, and what it is organized around."
        meta={`${filled.length} of ${genres.length} genres · ${subsInUse} of ${subTotal} subcategories in use · ${classified} books`}
        images={covers}
      />

      <div className="shelves">
        <p className="shelves-note">
          Each book stands on one shelf, by its main subcategory. {withSecond} books also carry a second subcategory,
          and are counted under both.
        </p>

        {filled.map(g => (
          <CoverShelf key={g.id} name={g.name} href={`/genre/${g.id}`} note={g.description} books={g.books}>
            {g.subs.length > 0 && (
              <nav className="shelf-subs" aria-label={`${g.name} subcategories`}>
                {g.subs.map(s => (
                  <Link key={s.id} href={`/genre/${s.id}`} className="shelf-sub">{s.name}<span>{s.count}</span></Link>
                ))}
              </nav>
            )}
          </CoverShelf>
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
