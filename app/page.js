import { getCollectionStats, getAntiquarianBooks } from '@/lib/books'
import PageShell from '@/app/components/PageShell'
import Link from 'next/link'
import OwnerOnly from '@/app/components/OwnerOnly'
import PageWall from '@/app/components/PageWall'

export const revalidate = 3600

export default async function Home() {
  const stats = await getCollectionStats()
  const { data: shelf } = await getAntiquarianBooks()
  const shelfYears = shelf.length ? `${shelf[0].year}–${shelf[shelf.length - 1].year}` : ''

  return (
    <PageShell active="/">
      <style>{`
        /* ── HERO ── */
        .hero {
          display: grid;
          grid-template-columns: 1fr 1fr;
          min-height: calc(100vh - 64px);
          border-bottom: 1px solid var(--rule);
          position: relative;
          overflow: hidden;
        }

        .hero-left {
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding: 6rem 4rem 6rem 5rem;
          border-right: 1px solid rgba(245, 240, 232, 0.08);
          text-shadow: 0 1px 14px rgba(0, 0, 0, 0.9);
          position: relative;
          z-index: 2;
          animation: fadeUp 0.9s 0.2s ease both;
        }

        .hero-eyebrow {
          font-family: var(--mono);
          font-size: 0.65rem;
          font-weight: 400;
          letter-spacing: 0.22em;
          text-transform: uppercase;
          color: #ec8a63; /* lighter coral: stays readable over the title-page wall */
          margin-bottom: 2rem;
        }

        .hero-title {
          font-family: var(--serif);
          font-size: clamp(3.5rem, 7vw, 6rem);
          font-weight: 300;
          line-height: 1.0;
          letter-spacing: -0.01em;
          color: var(--ink);
          margin-bottom: 0.4rem;
        }
        .hero-title em { font-style: italic; color: var(--coral); }

        .hero-subtitle {
          font-family: var(--serif);
          font-size: clamp(1.2rem, 2.5vw, 1.8rem);
          font-weight: 300;
          font-style: italic;
          color: #b9ad98;
          margin-bottom: 3.5rem;
          letter-spacing: 0.02em;
        }

        .hero-rule {
          width: 48px;
          height: 1px;
          background: var(--coral);
          margin-bottom: 2rem;
        }

        .hero-desc {
          font-family: var(--sans);
          font-size: 0.8rem;
          font-weight: 400;
          line-height: 1.9;
          color: #b9ad98;
          max-width: 34ch;
          letter-spacing: 0.03em;
        }

        .hero-actions {
          display: flex;
          gap: 1.2rem;
          margin-top: 3.5rem;
          align-items: center;
        }

        .btn-primary {
          font-family: var(--sans);
          font-size: 0.72rem;
          font-weight: 400;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          text-decoration: none;
          color: var(--parchment);
          background: var(--ink);
          padding: 0.85rem 2rem;
          transition: background 0.2s;
        }
        .btn-primary:hover { background: var(--coral); }
        .hero-left .btn-primary { text-shadow: none; }

        .btn-ghost {
          font-family: var(--sans);
          font-size: 0.72rem;
          font-weight: 400;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          text-decoration: none;
          color: #b9ad98;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          transition: color 0.2s;
        }
        .btn-ghost:hover { color: var(--ink); }
        .btn-ghost::after { content: '→'; font-family: var(--serif); }

        /* ── STATS GRID ── */
        .hero-right {
          display: grid;
          grid-template-columns: 1fr 1fr;
          grid-template-rows: 1fr 1fr;
          animation: fadeUp 0.9s 0.35s ease both;
          position: relative;
          z-index: 2;
        }

        .stat-cell {
          display: flex;
          flex-direction: column;
          justify-content: flex-end;
          padding: 3.5rem;
          border-bottom: 1px solid rgba(245, 240, 232, 0.1);
          background: rgba(17, 16, 9, 0.28);
          position: relative;
          transition: background 0.25s;
          cursor: default;
        }
        .stat-cell:nth-child(1) { border-right: 1px solid rgba(245, 240, 232, 0.1); }
        .stat-cell:nth-child(3) { border-right: 1px solid rgba(245, 240, 232, 0.1); border-bottom: none; }
        .stat-cell:nth-child(4) { border-bottom: none; }
        .stat-cell:hover { background: var(--warm-mid); }
        .stat-cell::before {
          content: attr(data-index);
          position: absolute;
          top: 2.2rem;
          left: 3.5rem;
          font-family: var(--mono);
          font-size: 0.6rem;
          letter-spacing: 0.2em;
          color: var(--rule);
        }

        .stat-value {
          font-family: var(--serif);
          font-size: clamp(2.8rem, 5vw, 4.5rem);
          font-weight: 300;
          line-height: 1;
          color: var(--ink);
          margin-bottom: 0.6rem;
          text-shadow: 0 2px 20px rgba(0, 0, 0, 0.85);
        }
        .stat-value .accent { color: var(--coral); }

        .stat-label {
          font-family: var(--sans);
          font-size: 0.65rem;
          font-weight: 300;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: #b9ad98;
        }

        .wall-caption {
          position: absolute;
          z-index: 3;
          left: 5rem;
          bottom: 1.6rem;
          font-family: var(--serif);
          font-style: italic;
          font-size: 0.85rem;
          color: #b9ad98;
          text-decoration: none;
          transition: color 0.2s;
        }
        .wall-caption:hover { color: var(--ink); }

        /* ── RESPONSIVE ── */
        @media (max-width: 1024px) {
          /* Spare height goes to the title block, not the stat cells. */
          .hero { grid-template-columns: 1fr; grid-template-rows: 1fr auto; min-height: calc(100svh - 64px); }
          .hero-left { padding: 4rem 2rem; border-right: none; border-bottom: 1px solid rgba(245, 240, 232, 0.1); }
          .wall-caption { display: none; }
          .hero-right { grid-template-columns: 1fr 1fr; }
        }

        @media (max-width: 640px) {
          .hero-left { padding: 3rem 1.25rem; }
          .stat-cell { padding: 1.4rem 1.25rem; }
          .stat-cell::before { display: none; } /* 01–04 markers: decorative, barely visible on phones */
        }
      `}</style>

      {/* HERO */}
      <section className="hero">
        <PageWall books={shelf} />
        <div className="hero-left">
          <p className="hero-eyebrow">Personal Cookbook Library</p>
          <h1 className="hero-title">Athenaeum<br /><em>Deipnon</em></h1>
          <p className="hero-subtitle">A library of culinary arts</p>
          <div className="hero-rule"></div>
          <p className="hero-desc">
            A personal archive of culinary knowledge — spanning centuries of tradition,
            technique, and taste.
          </p>
          <div className="hero-actions">
            <Link href="/collection" className="btn-primary">Browse Collection</Link>
            <Link href="/antiquarian" className="btn-ghost">The Antiquarian Shelf</Link>
          </div>
        </div>

        <div className="hero-right">
          <div className="stat-cell" data-index="01">
            <div className="stat-value">{stats.totalBooks ?? 0}</div>
            <div className="stat-label">Books in collection</div>
          </div>
          <OwnerOnly
            fallback={
              <div className="stat-cell" data-index="02">
                <div className="stat-value">{stats.chefs ?? 0}</div>
                <div className="stat-label">Chefs</div>
              </div>
            }
          >
            <div className="stat-cell" data-index="02">
              <div className="stat-value"><span className="accent">$</span>{Math.round(stats.totalValue ?? 0).toLocaleString()}</div>
              <div className="stat-label">Estimated value</div>
            </div>
          </OwnerOnly>
          <div className="stat-cell" data-index="03">
            <div className="stat-value">{stats.languages ?? 0}</div>
            <div className="stat-label">Languages</div>
          </div>
          <div className="stat-cell" data-index="04">
            <div className="stat-value">{stats.oldest ?? '—'}</div>
            <div className="stat-label">Oldest volume</div>
          </div>
        </div>
        {shelfYears && (
          <Link href="/antiquarian" className="wall-caption">Title pages from the antiquarian shelf, {shelfYears}</Link>
        )}
      </section>
    </PageShell>
  )
}
