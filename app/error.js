'use client'

import Link from 'next/link'

// Shown when a page throws, e.g. a catalogue read failed (lib/read-result.mjs).
// Pages already cached keep being served; this is only seen when there is no good copy.
export default function ErrorPage({ reset }) {
  return (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: '6rem 1.5rem 8rem', textAlign: 'center' }}>
      <style>{`
        .er-eyebrow { font-family: var(--mono); font-size: 0.7rem; letter-spacing: 0.18em; text-transform: uppercase; color: var(--muted, #8a8170); }
        .er h1 { font-family: var(--serif); font-weight: 300; font-size: clamp(2rem, 5vw, 3rem); margin: 1rem 0; }
        .er p { line-height: 1.6; }
        .er-links { display: flex; gap: 1.5rem; justify-content: center; flex-wrap: wrap; margin-top: 2rem; align-items: center; }
        .er-links button { font: inherit; background: none; border: 1px solid currentColor; padding: 0.4rem 1rem; cursor: pointer; }
      `}</style>
      <div className="er">
        <div className="er-eyebrow">Error</div>
        <h1>The catalogue could not be read</h1>
        <p>The library&rsquo;s records did not load just now. Please try again in a moment.</p>
        <nav className="er-links" aria-label="Where to go instead">
          <button type="button" onClick={() => reset()}>Try again</button>
          <Link href="/">Home</Link>
          <Link href="/collection">All books</Link>
        </nav>
      </div>
    </main>
  )
}
