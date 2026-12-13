import { cldThumb } from '@/lib/cloudinary-url.mjs'

// Page header in the home hero's language: a still, tilted mosaic of covers behind a dark
// tone, coral eyebrow, large light serif title, italic subtitle, coral rule, and stat cells.
// Server component, no client JavaScript, no motion.
//   eyebrow: string · title: node · subtitle: string · meta: string
//   stats: [{ value, label }] (up to 4) · images: [url], most important first
const COLS = 9
const PER = 4
// Tile slots [column, row] in the order images are placed. The tilted mosaic is cropped, so only
// about a dozen tiles show. Ranked by the share of each tile measured on screen at 1440×900 and
// 430×932 (2026-12-08): the first slots are fully visible on both; the rest follow.
const SLOTS = [[5, 2], [4, 2], [6, 2], [4, 1], [3, 2], [7, 2], [5, 3], [6, 1], [7, 3], [5, 1], [3, 1], [2, 1], [2, 2], [8, 2], [1, 1], [1, 2]]
const slotOrder = (() => {
  const all = []
  for (let c = 0; c < COLS; c++) for (let r = 0; r < PER; r++) all.push([c, r])
  const key = ([c, r]) => `${c},${r}`
  const ranked = SLOTS.map(key)
  const rest = all.map(key).filter(k => !ranked.includes(k))
  return Object.fromEntries([...ranked, ...rest].map((k, i) => [k, i]))
})()

export default function PageBand({ eyebrow, title, subtitle, meta, stats = [], images = [] }) {
  const pool = [...new Set(images.filter(Boolean))].map(u => cldThumb(u, 300))
  // The first images go to the most visible slots.
  const cols = pool.length
    ? Array.from({ length: COLS }, (_, c) => Array.from({ length: PER }, (_, r) => pool[slotOrder[`${c},${r}`] % pool.length]))
    : []

  return (
    <section className="band">
      <style>{`
        .band { position: relative; overflow: hidden; display: grid; grid-template-columns: 1.15fr 1fr;
          min-height: 420px; border-bottom: 1px solid var(--rule); }
        .band-mosaic { position: absolute; z-index: 0; left: 50%; top: 50%; width: 1900px; pointer-events: none;
          transform: translate(-50%, -50%) rotate(-12deg); display: flex; gap: 20px; justify-content: center; }
        .band-col { display: flex; flex-direction: column; gap: 20px; flex: 0 0 170px; }
        .band-col:nth-child(even) { margin-top: -110px; }
        .band-tile { aspect-ratio: 2 / 3; background: var(--warm-mid) center / cover no-repeat; border-radius: 2px;
          box-shadow: 0 14px 30px rgba(0,0,0,.5); filter: sepia(.35) saturate(.55) brightness(.62) contrast(1.05); }
        .band-tone { position: absolute; inset: 0; z-index: 1; pointer-events: none;
          background:
            linear-gradient(90deg, rgba(17,16,9,.95) 0%, rgba(17,16,9,.85) 45%, rgba(17,16,9,.7) 75%, rgba(17,16,9,.76) 100%),
            linear-gradient(180deg, rgba(17,16,9,.2) 0%, rgba(17,16,9,.55) 100%); }

        .band-text { position: relative; z-index: 2; display: flex; flex-direction: column; justify-content: center;
          padding: 4rem 3rem 3.5rem 5rem; text-shadow: 0 1px 14px rgba(0,0,0,.9); animation: fadeUp .7s .1s ease both; }
        .band-eyebrow { font-family: var(--mono); font-size: var(--text-min); letter-spacing: .22em; text-transform: uppercase;
          color: #ec8a63; margin-bottom: 1.4rem; }
        .band-title { font-family: var(--serif); font-size: clamp(2.8rem, 5vw, 4.4rem); font-weight: 300; line-height: 1;
          color: var(--ink); }
        .band-title em { font-style: italic; color: var(--coral); }
        .band-sub { font-family: var(--serif); font-style: italic; font-weight: 300; font-size: clamp(1.1rem, 1.8vw, 1.4rem);
          color: #b9ad98; margin-top: .7rem; max-width: 48ch; }
        .band-rule { width: 48px; height: 1px; background: var(--coral); margin: 1.6rem 0 1.1rem; }
        .band-meta { font-family: var(--mono); font-size: var(--text-min); letter-spacing: .1em; color: #b9ad98; }

        .band-stats { position: relative; z-index: 2; display: grid; grid-template-columns: 1fr 1fr; align-self: stretch;
          animation: fadeUp .7s .2s ease both; }
        .band-stat { display: flex; flex-direction: column; justify-content: flex-end; padding: 2rem 2.5rem;
          background: rgba(17,16,9,.28); border-left: 1px solid rgba(245,240,232,.1); border-bottom: 1px solid rgba(245,240,232,.1); }
        .band-stat:nth-child(n+3) { border-bottom: none; }
        .band-stat-value { font-family: var(--serif); font-weight: 300; font-size: clamp(2.2rem, 3.6vw, 3.2rem); line-height: 1;
          color: var(--ink); text-shadow: 0 2px 20px rgba(0,0,0,.85); margin-bottom: .5rem; }
        .band-stat-label { font-family: var(--sans); font-size: var(--text-min); letter-spacing: .18em; text-transform: uppercase; color: #b9ad98; }

        @media (max-width: 1024px) {
          .band { grid-template-columns: 1fr; min-height: 0; }
          .band-mosaic { width: 1200px; gap: 14px; }
          .band-col { flex-basis: 120px; gap: 14px; }
          .band-tone { background: linear-gradient(180deg, rgba(17,16,9,.86) 0%, rgba(17,16,9,.8) 60%, rgba(17,16,9,.74) 100%); }
          .band-text { padding: 3rem 2rem 2.2rem; }
          .band-stats { grid-template-columns: repeat(4, 1fr); border-top: 1px solid rgba(245,240,232,.1); }
          .band-stat { padding: 1.3rem 1.5rem; border-bottom: none; }
          .band-stat:first-child { border-left: none; }
        }
        @media (max-width: 640px) {
          .band-text { padding: 2.4rem 1.25rem 1.8rem; }
          .band-stats { grid-template-columns: 1fr 1fr; }
          .band-stat { padding: 1.1rem 1.25rem; }
          .band-stat:nth-child(odd) { border-left: none; }
          .band-stat:nth-child(-n+2) { border-bottom: 1px solid rgba(245,240,232,.1); }
        }
      `}</style>

      {cols.length > 0 && (
        <div className="band-mosaic" aria-hidden="true">
          {cols.map((tiles, c) => (
            <div className="band-col" key={c}>
              {tiles.map((src, i) => <div className="band-tile" key={i} style={{ backgroundImage: `url(${src})` }} />)}
            </div>
          ))}
        </div>
      )}
      <div className="band-tone" />

      <div className="band-text">
        {eyebrow && <p className="band-eyebrow">{eyebrow}</p>}
        <h1 className="band-title">{title}</h1>
        {subtitle && <p className="band-sub">{subtitle}</p>}
        {meta && <><div className="band-rule" /><p className="band-meta">{meta}</p></>}
      </div>

      {stats.length > 0 && (
        <div className="band-stats">
          {stats.slice(0, 4).map(s => (
            <div className="band-stat" key={s.label}>
              <div className="band-stat-value">{s.value}</div>
              <div className="band-stat-label">{s.label}</div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
