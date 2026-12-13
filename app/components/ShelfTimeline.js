import Link from 'next/link'
import { cldThumb } from '@/lib/cloudinary-url.mjs'

// Title-page plates evenly spaced along a shelf; a thin line runs from each plate
// down to its true year on the axis. Server-rendered SVG, no client JavaScript.
export default function ShelfTimeline({ books }) {
  if (!books.length) return null
  const n = books.length
  const first = Math.min(1550, Math.floor(books[0].year / 50) * 50)
  const last = 1900
  const span = last - first
  const pos = y => ((y - first) / span) * 100
  const slot = i => ((i + 0.5) / n) * 100
  const ticks = []
  for (let y = first; y <= last; y += 50) ticks.push(y)

  return (
    <div className="tl-scroll">
      <style>{`
        .tl-scroll { overflow-x: auto; padding: 1rem 5rem 6rem; }
        .tl-axis { position: relative; height: 520px; min-width: 900px; }
        .tl-axis::before { content: ''; position: absolute; left: 0; right: 0; top: 470px; height: 1px; background: var(--rule); }
        .tl-links { position: absolute; left: 0; width: 100%; top: 330px; height: 140px; overflow: visible; }
        .tl-links line { stroke: #5a5145; stroke-width: 1; vector-effect: non-scaling-stroke; }
        .tl-tick { position: absolute; top: 484px; font-family: var(--mono); font-size: var(--text-min); color: var(--muted); transform: translateX(-50%); }
        .tl-tick::before { content: ''; position: absolute; left: 50%; top: -14px; height: 7px; width: 1px; background: var(--rule); }
        .tl-dot { position: absolute; top: 466px; width: 9px; height: 9px; border-radius: 50%; background: var(--coral); transform: translateX(-50%); }
        .tl-pin { position: absolute; top: 0; transform: translateX(-50%); text-align: center; text-decoration: none; color: inherit; }
        .tl-plate { width: 100%; aspect-ratio: 160 / 230; max-height: 230px; margin: 0 auto; background: var(--warm-mid) center top / cover no-repeat;
          border: 1px solid var(--rule); filter: sepia(.2) brightness(.85); transition: filter .2s; }
        .tl-pin:hover .tl-plate { filter: none; }
        .tl-lbl { margin-top: .9rem; font-family: var(--serif); font-style: italic; font-size: .95rem; color: var(--ink); line-height: 1.3; }
        .tl-lbl span { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .tl-lbl small { display: block; font-style: normal; font-size: 1.5rem; font-weight: 300; margin-bottom: .15rem; }
        @media (max-width: 900px) { .tl-scroll { padding: 1rem 1.5rem 4rem; } }
      `}</style>
      <div className="tl-axis" style={{ minWidth: `max(900px, ${n * 130}px)` }}>
        <svg className="tl-links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {books.map((b, i) => <line key={b.id} x1={slot(i)} y1="0" x2={pos(b.year)} y2="100" />)}
        </svg>
        {ticks.map(y => <span key={y} className="tl-tick" style={{ left: `${pos(y)}%` }}>{y}</span>)}
        {books.map(b => <span key={b.id} className="tl-dot" style={{ left: `${pos(b.year)}%` }} />)}
        {books.map((b, i) => (
          <Link key={b.id} href={`/books/${b.id}`} className="tl-pin"
            style={{ left: `${slot(i)}%`, width: `min(170px, calc(${100 / n}% - 14px))` }}>
            <div className="tl-plate" style={b.plate ? { backgroundImage: `url(${cldThumb(b.plate, 400)})` } : undefined} />
            <div className="tl-lbl"><small>{b.year}</small><span>{b.title}</span></div>
          </Link>
        ))}
      </div>
    </div>
  )
}
