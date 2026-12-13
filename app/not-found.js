import PageShell from '@/app/components/PageShell'
import Link from 'next/link'

export const metadata = {
  title: 'Not found',
  robots: { index: false },
}

// Shown for any address with no page, and wherever a page calls notFound().
export default function NotFound() {
  return (
    <PageShell>
      <style>{`
        .nf { max-width: 640px; margin: 0 auto; padding: 6rem 1.5rem 8rem; text-align: center; }
        .nf-eyebrow { font-family: var(--mono); font-size: 0.7rem; letter-spacing: 0.18em; text-transform: uppercase; color: var(--muted, #8a8170); }
        .nf h1 { font-family: var(--serif); font-weight: 300; font-size: clamp(2rem, 5vw, 3rem); margin: 1rem 0; }
        .nf p { line-height: 1.6; }
        .nf-links { display: flex; gap: 1.5rem; justify-content: center; flex-wrap: wrap; margin-top: 2rem; }
      `}</style>
      <main className="nf">
        <div className="nf-eyebrow">404</div>
        <h1>Not on the shelves</h1>
        <p>There is no page at this address. The book, author or publisher may have been merged into another record or removed.</p>
        <nav className="nf-links" aria-label="Where to go instead">
          <Link href="/">Home</Link>
          <Link href="/collection">All books</Link>
          <Link href="/authors">Authors</Link>
          <Link href="/publishers">Publishers</Link>
        </nav>
      </main>
    </PageShell>
  )
}
