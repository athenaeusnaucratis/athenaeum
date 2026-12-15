import PageShell from '@/app/components/PageShell'
import ShelfTimeline from '@/app/components/ShelfTimeline'
import { getAntiquarianBooks, ANTIQUARIAN_LAST_YEAR } from '@/lib/books'
import { canonical } from '@/lib/seo.mjs'
import { readList } from '@/lib/read-result.mjs'

export const revalidate = 3600

export const metadata = {
  alternates: { canonical: canonical("/antiquarian") },
  title: 'The Antiquarian Shelf',
  description: `Cookbooks in the collection printed before ${ANTIQUARIAN_LAST_YEAR + 1}, each placed at its year.`,
}

export default async function AntiquarianPage() {
  const books = readList(await getAntiquarianBooks(), 'antiquarian books')
  const n = books.length
  const range = n ? `${books[0].year}–${books[n - 1].year}` : ''

  return (
    <PageShell active="/antiquarian">
      <style>{`
        .antq-head { padding: 4.5rem 5rem 2.5rem; animation: fadeUp 0.6s 0.1s ease both; }
        .antq-eyebrow { font-family: var(--mono); font-size: var(--text-min); letter-spacing: 0.22em; text-transform: uppercase;
          color: var(--coral); margin-bottom: 1.5rem; }
        .antq-title { font-family: var(--serif); font-size: clamp(2.4rem, 5vw, 3.6rem); font-weight: 300; line-height: 1.05; color: var(--ink); }
        .antq-title em { font-style: italic; color: var(--coral); }
        .antq-sub { font-family: var(--serif); font-style: italic; color: var(--muted); font-size: 1.15rem; margin-top: 0.8rem; max-width: 52ch; }
        .antq-meta { font-family: var(--mono); font-size: var(--text-min); letter-spacing: 0.12em; color: var(--muted); margin-top: 1.5rem; }
        .antq-body { border-bottom: 1px solid var(--rule); animation: fadeUp 0.6s 0.25s ease both; }
        .antq-empty { padding: 0 5rem 5rem; font-family: var(--serif); font-style: italic; color: var(--muted); }
        @media (max-width: 900px) {
          .antq-head { padding: 3rem 1.5rem 1.5rem; }
          .antq-empty { padding: 0 1.5rem 3rem; }
        }
      `}</style>

      <header className="antq-head">
        <p className="antq-eyebrow">Before {ANTIQUARIAN_LAST_YEAR + 1}</p>
        <h1 className="antq-title">The Antiquarian <em>Shelf</em></h1>
        <p className="antq-sub">Cookbooks printed before {ANTIQUARIAN_LAST_YEAR + 1}, each placed at its year.</p>
        {n > 0 && <p className="antq-meta">{n} {n === 1 ? 'volume' : 'volumes'} · {range}</p>}
      </header>

      <section className="antq-body">
        {n > 0 ? <ShelfTimeline books={books} /> : <p className="antq-empty">No volumes on the shelf yet.</p>}
      </section>
    </PageShell>
  )
}
