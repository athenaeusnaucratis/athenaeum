'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { cldThumb } from '@/lib/cloudinary-url.mjs'

// The authors page below the band: a "most on the shelves" strip, then a catalogue-style
// A–Z index in columns, filed by surname. Letters jump to their section; the box filters.
//   authors: [{ id, name, filed, letter, bookCount, notableTitle, notableYear }] sorted by filed
//   featured: the same shape plus covers: [url]
const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '#']
const article = w => (/^[aeiou]/i.test(w) ? 'an' : 'a')
const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// Also used for publishers: hrefBase, anchor and noun change the links and wording, and
// invert={false} stops "Surname, Given" styling for names that are filed as written.
export default function AuthorIndex({ authors, featured = [], hrefBase = '/authors', anchor = 'authors', noun = 'author', invert = true }) {
  const [query, setQuery] = useState('')

  const groups = useMemo(() => {
    const q = fold(query.trim())
    const shown = q ? authors.filter(a => fold(`${a.name} ${a.filed}`).includes(q)) : authors
    const g = {}
    for (const a of shown) (g[a.letter] ||= []).push(a)
    return g
  }, [authors, query])
  const shownCount = Object.values(groups).reduce((s, g) => s + g.length, 0)

  return (
    <>
      <style>{`
        /* ── MOST ON THE SHELVES ── */
        .ai-featured { padding: 3.5rem 5rem 3rem; border-bottom: 1px solid var(--rule); }
        .ai-section-label { font-family: var(--mono); font-size: var(--text-min); letter-spacing: .22em; text-transform: uppercase;
          color: #ec8a63; margin-bottom: 2rem; display: flex; align-items: center; gap: 1rem; }
        .ai-section-label::after { content: ''; flex: 1; height: 1px; background: var(--rule); }
        .ai-cards { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 2.5rem 2rem; }
        .ai-card { text-decoration: none; color: inherit; display: block; }
        .ai-stack { position: relative; height: 150px; margin-bottom: 1.1rem; }
        .ai-stack-cover { position: absolute; bottom: 0; width: 84px; aspect-ratio: 2 / 3; border-radius: 2px;
          background: var(--warm-mid) center / cover no-repeat; box-shadow: 0 10px 24px rgba(0,0,0,.55);
          transition: transform .25s ease; }
        .ai-stack-cover:nth-child(1) { left: 0; z-index: 3; }
        .ai-stack-cover:nth-child(2) { left: 46px; z-index: 2; transform: rotate(4deg); filter: brightness(.75); }
        .ai-stack-cover:nth-child(3) { left: 92px; z-index: 1; transform: rotate(8deg); filter: brightness(.55); }
        .ai-card:hover .ai-stack-cover:nth-child(1) { transform: translateY(-4px); }
        .ai-card:hover .ai-stack-cover:nth-child(2) { transform: rotate(6deg) translateX(6px); }
        .ai-card:hover .ai-stack-cover:nth-child(3) { transform: rotate(11deg) translateX(12px); }
        .ai-card-name { font-family: var(--serif); font-size: 1.2rem; font-weight: 400; line-height: 1.2; color: var(--ink);
          transition: color .15s; }
        .ai-card:hover .ai-card-name { color: var(--coral); }
        .ai-card-count { font-family: var(--mono); font-size: var(--text-min); letter-spacing: .12em; text-transform: uppercase;
          color: #b9ad98; margin-top: .45rem; }

        /* ── LETTER BAR (sticky under the 64px nav) ── */
        .ai-bar { position: sticky; top: 64px; z-index: 20; display: flex; align-items: center; gap: 2rem;
          padding: .9rem 5rem; background: rgba(17,16,9,.94); backdrop-filter: blur(10px);
          border-bottom: 1px solid var(--rule); }
        .ai-search { flex: 0 0 240px; background: transparent; border: none; border-bottom: 1px solid var(--rule);
          color: var(--ink); font-family: var(--serif); font-size: 1rem; font-style: italic; padding: .35rem 0; }
        .ai-search:focus { border-bottom-color: var(--coral); }
        .ai-search::placeholder { color: var(--muted); }
        .ai-letters { display: flex; flex-wrap: wrap; gap: .1rem; }
        .ai-letter { font-family: var(--mono); font-size: var(--text-min); letter-spacing: .06em; width: 1.7rem; text-align: center;
          padding: .35rem 0; color: #b9ad98; text-decoration: none; border-radius: 2px; transition: color .15s, background .15s; }
        a.ai-letter:hover { color: var(--ink); background: var(--warm-mid); }
        span.ai-letter { color: #3d3a33; }
        .ai-count { margin-left: auto; font-family: var(--mono); font-size: var(--text-min); letter-spacing: .1em; color: var(--muted);
          white-space: nowrap; }

        /* ── INDEX ── */
        .ai-group { display: grid; grid-template-columns: 7rem 1fr; padding: 2.4rem 5rem 2.2rem 0;
          border-bottom: 1px solid var(--rule); scroll-margin-top: 130px; }
        .ai-group-letter { font-family: var(--serif); font-size: 3.2rem; font-weight: 300; font-style: italic; line-height: 1;
          color: var(--coral); text-align: right; padding-right: 2rem; align-self: start; position: sticky; top: 140px; }
        .ai-cols { column-width: 250px; column-gap: 3rem; }
        .ai-entry { display: block; break-inside: avoid; padding: .5rem 0 .6rem; text-decoration: none; color: inherit; }
        .ai-name { font-family: var(--serif); font-size: 1.1rem; line-height: 1.25; color: var(--ink); transition: color .15s; }
        .ai-given { color: #b9ad98; }
        .ai-n { font-family: var(--mono); font-size: var(--text-min); letter-spacing: .06em; color: #ec8a63; margin-left: .45rem;
          vertical-align: .15em; }
        .ai-notable { font-family: var(--serif); font-style: italic; font-size: .86rem; color: var(--muted); margin-top: .1rem;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transition: color .15s; }
        .ai-entry:hover .ai-name { color: var(--coral); }
        .ai-entry:hover .ai-notable { color: #b9ad98; }
        .ai-empty { font-family: var(--serif); font-style: italic; color: #b9ad98; padding: 3rem 5rem; }

        @media (max-width: 1024px) {
          .ai-featured { padding: 2.5rem 2rem; }
          .ai-cards { display: flex; overflow-x: auto; gap: 1.5rem; padding-bottom: .5rem; scroll-snap-type: x mandatory;
            scrollbar-width: none; }
          .ai-card { flex: 0 0 170px; scroll-snap-align: start; }
          .ai-bar { padding: .8rem 2rem; gap: 1rem; flex-wrap: wrap; }
          .ai-search { flex: 1 1 100%; }
          .ai-count { display: none; }
          .ai-group { grid-template-columns: 1fr; padding: 1.8rem 2rem; scroll-margin-top: 170px; }
          .ai-group-letter { position: static; text-align: left; padding: 0 0 .8rem; font-size: 2.4rem; }
        }
        @media (max-width: 640px) {
          .ai-featured { padding: 2rem 1.25rem; }
          .ai-bar { padding: .7rem 1.25rem; }
          .ai-letters { flex-wrap: nowrap; overflow-x: auto; width: 100%; scrollbar-width: none; }
          .ai-letter { flex: 0 0 1.9rem; }
          .ai-group { padding: 1.5rem 1.25rem; scroll-margin-top: 150px; }
          .ai-entry { padding: .35rem 0; }
          .ai-notable { display: none; }
        }
      `}</style>

      {featured.length > 0 && !query && (
        <section className="ai-featured">
          <div className="ai-section-label">Most on the shelves</div>
          <div className="ai-cards">
            {featured.map(a => (
              <Link key={a.id} href={`${hrefBase}/${a.id}`} className="ai-card">
                <div className="ai-stack" aria-hidden="true">
                  {a.covers.map((c, i) => (
                    <div key={i} className="ai-stack-cover" style={{ backgroundImage: `url(${cldThumb(c, 200)})` }} />
                  ))}
                </div>
                <div className="ai-card-name">{a.name}</div>
                <div className="ai-card-count">{a.bookCount} books</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="ai-bar">
        <input className="ai-search" type="search" placeholder={`Find ${article(noun)} ${noun}…`} value={query}
          onChange={e => setQuery(e.target.value)} aria-label={`Find ${article(noun)} ${noun}`} />
        <nav className="ai-letters" aria-label="Jump to letter">
          {LETTERS.map(l => groups[l]
            ? <a key={l} className="ai-letter" href={`#${anchor}-${l === '#' ? 'other' : l}`}>{l}</a>
            : <span key={l} className="ai-letter">{l}</span>)}
        </nav>
        <span className="ai-count">{shownCount} of {authors.length}</span>
      </div>

      <div className="ai-index">
        {LETTERS.filter(l => groups[l]).map(l => (
          <section key={l} id={`${anchor}-${l === '#' ? 'other' : l}`} className="ai-group">
            <div className="ai-group-letter">{l}</div>
            <div className="ai-cols">
              {groups[l].map(a => {
                const comma = invert ? a.filed.indexOf(', ') : -1
                const head = comma > 0 ? a.filed.slice(0, comma) : a.filed
                const given = comma > 0 ? a.filed.slice(comma) : ''
                return (
                  <Link key={a.id} href={`${hrefBase}/${a.id}`} className="ai-entry">
                    <div className="ai-name">
                      {head}<span className="ai-given">{given}</span>
                      {a.bookCount > 1 && <span className="ai-n">{a.bookCount}</span>}
                    </div>
                    {a.notableTitle && (
                      <div className="ai-notable">{a.notableTitle}{a.notableYear ? `, ${a.notableYear}` : ''}</div>
                    )}
                  </Link>
                )
              })}
            </div>
          </section>
        ))}
        {shownCount === 0 && <p className="ai-empty">No {noun} matches “{query}”.</p>}
      </div>
    </>
  )
}
