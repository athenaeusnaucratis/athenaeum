import { cldThumb } from '@/lib/cloudinary-url.mjs'

// A tilted wall of title pages, colophons and bindings from the antiquarian shelf,
// drifting very slowly behind the home hero. Pure CSS: no client JavaScript.
// Columns alternate direction; each column's tiles are doubled so the loop is seamless.
const COLS = 11
const PER = 6

export default function PageWall({ books }) {
  // Title pages first (one per book), then every other photo, without repeats.
  const seen = new Set()
  const pool = []
  const add = url => { if (url && !seen.has(url)) { seen.add(url); pool.push(cldThumb(url, 420)) } }
  for (const b of books) add(b.plate)
  for (const b of books) b.images.forEach(add)
  if (!pool.length) return null

  const cols = []
  for (let c = 0; c < COLS; c++) {
    const tiles = []
    for (let r = 0; r < PER; r++) tiles.push(pool[(c * 3 + r * 7) % pool.length])
    cols.push(tiles)
  }

  return (
    <>
      <style>{`
        .wall {
          position: absolute; z-index: 0; left: 50%; top: 50%; width: 2600px;
          transform: translate(-50%, -50%) rotate(-18deg);
          display: flex; gap: 26px; justify-content: center;
          pointer-events: none;
        }
        .wall-col { display: flex; flex-direction: column; gap: 26px; flex: 0 0 210px;
          animation: wallUp 240s linear infinite; }
        .wall-col:nth-child(odd) { margin-top: -150px; }
        .wall-col:nth-child(even) { animation-name: wallDown; }
        @keyframes wallUp { from { transform: translateY(0) } to { transform: translateY(-50%) } }
        @keyframes wallDown { from { transform: translateY(-50%) } to { transform: translateY(0) } }
        @media (prefers-reduced-motion: reduce) { .wall-col { animation: none; } }
        .wall-tile {
          aspect-ratio: 3 / 4.3; background-size: cover; background-position: center top;
          border-radius: 3px; box-shadow: 0 18px 40px rgba(0,0,0,.55);
          filter: sepia(.25) brightness(.78) contrast(1.05);
        }
        .wall-tone {
          position: absolute; inset: 0; z-index: 1; pointer-events: none;
          background:
            linear-gradient(90deg, rgba(17,16,9,.94) 0%, rgba(17,16,9,.80) 38%, rgba(17,16,9,.55) 62%, rgba(17,16,9,.62) 100%),
            radial-gradient(ellipse at 75% 50%, rgba(17,16,9,0) 0%, rgba(17,16,9,.5) 80%);
        }
        @media (max-width: 1024px) {
          .wall { width: 1400px; gap: 16px; }
          .wall-col { flex-basis: 140px; gap: 16px; }
          /* Text spans the full width on narrow screens, so darken evenly instead of left-to-right. */
          .wall-tone { background: linear-gradient(180deg, rgba(17,16,9,.86) 0%, rgba(17,16,9,.82) 65%, rgba(17,16,9,.7) 100%); }
        }
      `}</style>
      <div className="wall" aria-hidden="true">
        {cols.map((tiles, c) => (
          <div className="wall-col" key={c}>
            {[...tiles, ...tiles].map((src, i) => (
              <div className="wall-tile" key={i} style={{ backgroundImage: `url(${src})` }} />
            ))}
          </div>
        ))}
      </div>
      <div className="wall-tone" />
    </>
  )
}
