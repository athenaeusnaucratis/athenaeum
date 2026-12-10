import { supabase } from '@/lib/supabase'
import PageShell from '@/app/components/PageShell'
import PageBand from '@/app/components/PageBand'
import CoverShelf, { SHELF_CSS } from '@/app/components/CoverShelf'
import Link from 'next/link'

export const revalidate = 3600

// Collections with at least this many books get a shelf; smaller ones are listed as links.
const SHELF_MIN = 3

export default async function CollectionsPage() {
  const { data: collections, error } = await supabase
    .from('collections')
    .select('id, name, description, book_collections(books(id, title, cover_image_url, estimated_value_usd, publication_year))')

  if (error) return <p style={{ padding: '2rem', color: 'red' }}>Error: {error.message}</p>

  const byValue = (x, y) => (Number(y.estimated_value_usd) || 0) - (Number(x.estimated_value_usd) || 0)
    || (y.publication_year || 0) - (x.publication_year || 0)

  const all = (collections ?? [])
    .map(c => ({
      id: c.id,
      name: c.name,
      description: c.description,
      books: (c.book_collections ?? []).map(bc => bc.books).filter(Boolean).sort(byValue),
    }))
    .filter(c => c.books.length > 0)
    .sort((a, b) => b.books.length - a.books.length || a.name.localeCompare(b.name))

  const shelves = all.filter(c => c.books.length >= SHELF_MIN)
  const small = all.filter(c => c.books.length < SHELF_MIN).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))
  const distinctBooks = new Set(all.flatMap(c => c.books.map(b => b.id))).size

  // Band mosaic: the most valuable covers, taken round-robin so every large collection shows.
  const covers = []
  for (let i = 0; covers.length < 60 && i < 60; i++) {
    for (const c of shelves) {
      const b = c.books.filter(b => b.cover_image_url)[i]
      if (b) covers.push(b.cover_image_url)
    }
  }

  return (
    <PageShell active="/collections">
      <style>{`
        .shelves { padding: 1rem 0 3rem; }
        ${SHELF_CSS}
        .small-colls { padding: 2.4rem 5rem 0; }
        .small-colls-label { font-family: var(--mono); font-size: .6rem; letter-spacing: .18em; text-transform: uppercase;
          color: var(--muted); margin-bottom: 1rem; }
        .small-colls-list { display: flex; flex-wrap: wrap; gap: .6rem 1.8rem; }
        .small-coll { font-family: var(--serif); font-size: 1.05rem; color: var(--ink); text-decoration: none; transition: color .15s; }
        .small-coll span { font-family: var(--mono); font-size: .6rem; color: var(--muted); margin-left: .35rem; }
        .small-coll:hover { color: var(--coral); }
        .empty-state { font-family: var(--serif); font-size: 1rem; font-style: italic; color: var(--muted); padding: 3rem 5rem; }
        @media (max-width: 900px) {
          .small-colls, .empty-state { padding-left: 1.25rem; padding-right: 1.25rem; }
        }
      `}</style>

      <PageBand
        eyebrow="Curated"
        title={<>The <em>Collections</em></>}
        subtitle="Sets, series and themes gathered across the shelves."
        meta={`${all.length} collections · ${distinctBooks} books`}
        images={covers}
      />

      {all.length === 0 ? (
        <p className="empty-state">No collections yet. Create one from any book&rsquo;s detail page.</p>
      ) : (
        <div className="shelves">
          {shelves.map(c => (
            <CoverShelf key={c.id} name={c.name} href={`/collections/${c.id}`} note={c.description} books={c.books} />
          ))}

          {small.length > 0 && (
            <nav className="small-colls" aria-label="Smaller collections">
              <p className="small-colls-label">Smaller collections</p>
              <div className="small-colls-list">
                {small.map(c => (
                  <Link key={c.id} href={`/collections/${c.id}`} className="small-coll">{c.name}<span>{c.books.length}</span></Link>
                ))}
              </div>
            </nav>
          )}
        </div>
      )}
    </PageShell>
  )
}
