'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'

// The chefs page below the band: country filters, then a portrait gallery filed by surname.
// Photos come from many sites in many colours, so all share one warm tone; colour on hover.
//   chefs: [{ id, name, filed, nationality, photo, titles, birth, death, bookCount }]
//   action: optional node shown at the right of the filter bar (the owner's "Add chef")
const OTHER = 'Other'

function Portrait({ chef }) {
  const [failed, setFailed] = useState(false)
  if (!chef.photo || failed) {
    return <div className="cg-photo cg-initial" aria-hidden="true">{chef.filed.charAt(0)}</div>
  }
  return (
    <div className="cg-photo">
      <img src={chef.photo} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    </div>
  )
}

export default function ChefGallery({ chefs, action = null }) {
  const [country, setCountry] = useState('')

  // Countries with two or more chefs get their own filter; the rest share "Other".
  const { chips, groupOf } = useMemo(() => {
    const n = {}
    for (const c of chefs) if (c.nationality) n[c.nationality] = (n[c.nationality] || 0) + 1
    const named = Object.entries(n).filter(([, k]) => k >= 2).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    const keep = new Set(named.map(([k]) => k))
    const groupOf = c => (keep.has(c.nationality) ? c.nationality : OTHER)
    const other = chefs.filter(c => groupOf(c) === OTHER).length
    return { chips: [...named, ...(other ? [[OTHER, other]] : [])], groupOf }
  }, [chefs])

  const shown = country ? chefs.filter(c => groupOf(c) === country) : chefs

  return (
    <>
      <style>{`
        .cg-bar { display: flex; align-items: center; gap: .4rem 1.4rem; flex-wrap: wrap; padding: 1.4rem 5rem;
          border-bottom: 1px solid var(--rule); }
        .cg-chip { font-family: var(--mono); font-size: .62rem; letter-spacing: .12em; text-transform: uppercase;
          color: #b9ad98; background: none; border: none; padding: .45rem 0; cursor: pointer;
          border-bottom: 1px solid transparent; transition: color .15s, border-color .15s; }
        .cg-chip:hover { color: var(--ink); }
        .cg-chip.active { color: #ec8a63; border-bottom-color: #ec8a63; }
        .cg-chip-n { color: #8a8070; margin-left: .35rem; }
        .cg-spacer { flex: 1; }
        .cg-add { font-family: var(--mono); font-size: .6rem; letter-spacing: .1em; text-transform: uppercase;
          color: var(--parchment); background: var(--coral); padding: .6rem 1.2rem; text-decoration: none; }
        .cg-add:hover { opacity: .85; }

        .cg-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 3rem 1.6rem;
          padding: 3rem 5rem 4.5rem; }
        .cg-card { text-decoration: none; color: inherit; display: block; min-width: 0; }
        .cg-photo { aspect-ratio: 4 / 5; overflow: hidden; background: var(--warm-mid); border-radius: 2px;
          box-shadow: 0 12px 28px rgba(0,0,0,.45); margin-bottom: 1rem; }
        .cg-photo img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 22%; display: block;
          filter: grayscale(.85) sepia(.35) brightness(.86) contrast(1.06);
          transition: filter .35s ease, transform .5s ease; }
        .cg-card:hover .cg-photo img { filter: none; transform: scale(1.03); }
        .cg-initial { display: flex; align-items: center; justify-content: center; font-family: var(--serif);
          font-style: italic; font-weight: 300; font-size: 4rem; color: var(--coral);
          background: linear-gradient(160deg, #24211c, #17150f); border: 1px solid var(--rule); }
        .cg-name { font-family: var(--serif); font-size: 1.2rem; line-height: 1.2; color: var(--ink); transition: color .15s; }
        .cg-card:hover .cg-name { color: var(--coral); }
        .cg-meta { font-family: var(--mono); font-size: .58rem; letter-spacing: .1em; text-transform: uppercase;
          color: #b9ad98; margin-top: .45rem; }
        .cg-rest { font-family: var(--serif); font-style: italic; font-size: .9rem; color: #8a8070; margin-top: .35rem;
          line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

        @media (max-width: 1024px) {
          .cg-bar { padding: 1.2rem 2rem; }
          .cg-grid { padding: 2.5rem 2rem 3.5rem; }
        }
        @media (max-width: 640px) {
          .cg-bar { padding: 1rem 1.25rem; flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
          .cg-chip { white-space: nowrap; }
          .cg-grid { grid-template-columns: 1fr 1fr; gap: 2rem 1rem; padding: 2rem 1.25rem 3rem; }
          .cg-name { font-size: 1.05rem; }
        }
      `}</style>

      <div className="cg-bar">
        <button className={`cg-chip${country === '' ? ' active' : ''}`} onClick={() => setCountry('')}>
          All<span className="cg-chip-n">{chefs.length}</span>
        </button>
        {chips.map(([k, n]) => (
          <button key={k} className={`cg-chip${country === k ? ' active' : ''}`} onClick={() => setCountry(k)}>
            {k}<span className="cg-chip-n">{n}</span>
          </button>
        ))}
        <span className="cg-spacer" />
        {action}
      </div>

      <div className="cg-grid">
        {shown.map(c => {
          const years = c.birth && c.death ? `${c.birth}–${c.death}` : c.birth ? `b. ${c.birth}` : c.death ? `d. ${c.death}` : ''
          const meta = [c.nationality, years, c.bookCount > 1 ? `${c.bookCount} books` : ''].filter(Boolean).join(' · ')
          return (
            <Link key={c.id} href={`/chefs/${c.id}`} className="cg-card">
              <Portrait chef={c} />
              <div className="cg-name">{c.name}</div>
              {meta && <div className="cg-meta">{meta}</div>}
              {c.titles.length > 0 && (
                <div className="cg-rest">
                  {c.titles.slice(0, 2).join(' · ')}{c.titles.length > 2 ? ` +${c.titles.length - 2}` : ''}
                </div>
              )}
            </Link>
          )
        })}
      </div>
    </>
  )
}
