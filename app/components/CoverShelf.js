import Link from 'next/link'
import { cldThumb } from '@/lib/cloudinary-url.mjs'

// One shelf: a linked name, a count, an optional note, a row of covers and an "All N" tile.
// Used by the Category and Language pages. Server component.
//   name · href · note (string, shown under the name) · books: [{ id, title, cover_image_url }]
//   in display order · max (covers shown) · children: anything under the row (e.g. sub-links)
export const SHELF_CSS = `
  .shelf { padding: 2.6rem 5rem 2.4rem; border-bottom: 1px solid var(--rule); animation: fadeUp .5s ease both; }
  .shelf-head { display: grid; grid-template-columns: 1fr auto; gap: 2rem; align-items: baseline; }
  .shelf-name { font-family: var(--serif); font-weight: 300; font-size: clamp(1.7rem, 2.6vw, 2.3rem); line-height: 1.05;
    color: var(--ink); text-decoration: none; transition: color .15s; }
  .shelf-name:hover { color: var(--coral); }
  .shelf-count { font-family: var(--mono); font-size: var(--text-min); letter-spacing: .1em; color: var(--muted); white-space: nowrap; }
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
    font-family: var(--mono); font-size: var(--text-min); letter-spacing: .12em; text-transform: uppercase; color: var(--muted);
    text-decoration: none; transition: color .15s, border-color .15s; }
  .shelf-more:hover { color: var(--coral); border-color: var(--coral); }

  @media (max-width: 900px) {
    .shelf { padding: 2rem 1.25rem 1.8rem; }
    .shelf-head { grid-template-columns: 1fr; gap: .3rem; }
    .shelf-book, .shelf-more { flex-basis: 92px; }
  }
`

export default function CoverShelf({ name, href, note, books, max = 10, children }) {
  return (
    <section className="shelf">
      <div className="shelf-head">
        <Link href={href} className="shelf-name">{name}</Link>
        <div className="shelf-count"><b>{books.length}</b>book{books.length === 1 ? '' : 's'}</div>
      </div>
      {note && <p className="shelf-desc">{note}</p>}

      <div className="shelf-row">
        {books.slice(0, max).map(b => (
          <Link key={b.id} href={`/books/${b.id}`} className="shelf-book" title={b.title}>
            <div className="shelf-cover"
              style={b.cover_image_url ? { backgroundImage: `url(${cldThumb(b.cover_image_url, 240)})` } : undefined}>
              {!b.cover_image_url && b.title}
            </div>
            <div className="shelf-title">{b.title}</div>
          </Link>
        ))}
        {books.length > max && <Link href={href} className="shelf-more">All {books.length} →</Link>}
      </div>

      {children}
    </section>
  )
}
