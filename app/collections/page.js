import { supabase } from '@/lib/supabase'
import PageShell from '@/app/components/PageShell'
import PageBand from '@/app/components/PageBand'
import CoverShelf, { SHELF_CSS } from '@/app/components/CoverShelf'
import Link from 'next/link'
import { cldThumb } from '@/lib/cloudinary-url.mjs'
import { canonical } from '@/lib/seo.mjs'

export const metadata = {
  title: "The Collections",
  description: "Sets, series and themes gathered across the shelves.",
  alternates: { canonical: canonical("/collections") },
}

export const revalidate = 3600

// Collections with at least this many books get a shelf; smaller ones are listed as links.
const SHELF_MIN = 3
// Collections named for a decade ("1970s") are shown together, in time order.
const DECADE = /^\d{4}s$/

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

  const decades = all.filter(c => DECADE.test(c.name)).sort((a, b) => a.name.localeCompare(b.name))
  const themed = all.filter(c => !DECADE.test(c.name))
  const shelves = themed.filter(c => c.books.length >= SHELF_MIN)
  const small = themed.filter(c => c.books.length < SHELF_MIN).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))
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
        .small-colls-label { font-family: var(--mono); font-size: var(--text-min); letter-spacing: .18em; text-transform: uppercase;
          color: var(--muted); margin-bottom: 1rem; }
        .small-colls-list { display: flex; flex-wrap: wrap; gap: .6rem 1.8rem; }
        .small-coll { font-family: var(--serif); font-size: 1.05rem; color: var(--ink); text-decoration: none; transition: color .15s; }
        .small-coll span { font-family: var(--mono); font-size: var(--text-min); color: var(--muted); margin-left: .35rem; }
        .small-coll:hover { color: var(--coral); }
        .decades { padding: 3rem 5rem 0; }
        .decades-label { font-family: var(--serif); font-weight: 300; font-size: clamp(1.7rem, 2.6vw, 2.3rem); color: var(--ink); }
        .decades-sub { font-family: var(--serif); font-style: italic; font-size: .98rem; color: var(--muted); margin-top: .4rem; }
        .decades-row { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 1.1rem; margin-top: 1.6rem; }
        .decade { text-decoration: none; color: inherit; }
        .decade-cover { aspect-ratio: 2 / 3; border-radius: 2px; background: var(--warm-mid) center / cover no-repeat;
          box-shadow: 0 10px 22px rgba(0,0,0,.45); position: relative; overflow: hidden; transition: transform .2s; }
        .decade-cover::after { content: ''; position: absolute; inset: 0;
          background: linear-gradient(180deg, rgba(17,16,9,0) 35%, rgba(17,16,9,.88) 100%); }
        .decade:hover .decade-cover { transform: translateY(-4px); }
        .decade-name { position: absolute; z-index: 1; left: .7rem; bottom: .55rem; font-family: var(--serif); font-weight: 300;
          font-size: 1.5rem; line-height: 1; color: var(--ink); text-shadow: 0 1px 10px rgba(0,0,0,.9); transition: color .15s; }
        .decade:hover .decade-name { color: var(--coral); }
        .decade-count { font-family: var(--mono); font-size: var(--text-min); letter-spacing: .1em; color: var(--muted); margin-top: .5rem; }
        .empty-state { font-family: var(--serif); font-size: 1rem; font-style: italic; color: var(--muted); padding: 3rem 5rem; }
        @media (max-width: 900px) {
          .decades { padding: 2.2rem 1.25rem 0; }
          .decades-row { grid-template-columns: repeat(3, 1fr); gap: .8rem; }
          .small-colls, .empty-state { padding-left: 1.25rem; padding-right: 1.25rem; }
        }
      `}</style>

      <PageBand
        eyebrow="Curated"
        title={<>The <em>Collections</em></>}
        subtitle="Sets, series and themes gathered across the shelves."
        meta={`${themed.length} collections · ${decades.length} decades · ${distinctBooks} books`}
        images={covers}
      />

      {all.length === 0 ? (
        <p className="empty-state">No collections yet. Create one from any book&rsquo;s detail page.</p>
      ) : (
        <div className="shelves">
          {shelves.map(c => (
            <CoverShelf key={c.id} name={c.name} href={`/collections/${c.id}`} note={c.description} books={c.books} />
          ))}

          {decades.length > 0 && (
            <section className="decades" aria-label="By decade">
              <h2 className="decades-label">By decade</h2>
              <p className="decades-sub">The shelves by the decade each book was published.</p>
              <div className="decades-row">
                {decades.map(d => {
                  const cover = d.books.find(b => b.cover_image_url)?.cover_image_url
                  return (
                    <Link key={d.id} href={`/collections/${d.id}`} className="decade">
                      <div className="decade-cover" style={cover ? { backgroundImage: `url(${cldThumb(cover, 240)})` } : undefined}>
                        <span className="decade-name">{d.name}</span>
                      </div>
                      <div className="decade-count">{d.books.length} book{d.books.length === 1 ? '' : 's'}</div>
                    </Link>
                  )
                })}
              </div>
            </section>
          )}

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
