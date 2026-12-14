import { Fragment } from 'react'

// The book's full credits list from its copyright page (books.credits,
// lib/credits.mjs), folded away under the book's details. Plain text.
export default function FullCredits({ credits }) {
  if (!Array.isArray(credits) || credits.length === 0) return null
  return (
    <details className="full-credits">
      <style>{`
        .full-credits { margin-top: 1.5rem; border-top: 1px solid var(--rule); padding-top: 0.9rem; }
        .full-credits summary {
          font-family: var(--mono); font-size: var(--text-min);
          letter-spacing: 0.14em; text-transform: uppercase;
          color: var(--muted); cursor: pointer;
        }
        .full-credits summary:hover { color: var(--ink); }
        .full-credits ul { list-style: none; margin: 0.8rem 0 0; padding: 0; }
        .full-credits li { display: grid; grid-template-columns: minmax(8rem, 14rem) 1fr; gap: 0.8rem; padding: 0.25rem 0; }
        .full-credits li.in-group { padding-left: 1rem; }
        .full-credits .fc-role {
          font-family: var(--mono); font-size: var(--text-min);
          letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted);
        }
        .full-credits .fc-name { font-family: var(--serif); font-size: 0.95rem; color: var(--ink); }
        .full-credits .fc-group {
          display: block; margin-top: 0.5rem;
          font-family: var(--mono); font-size: var(--text-min);
          letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted);
        }
        @media (max-width: 640px) {
          .full-credits li { grid-template-columns: 1fr; gap: 0.1rem; }
        }
      `}</style>
      <summary>Full credits ({credits.length})</summary>
      <ul>
        {credits.map((c, i) => (
          <Fragment key={i}>
            {c.group && c.group !== credits[i - 1]?.group && <li className="fc-group">{c.group}</li>}
            <li className={c.group ? 'in-group' : undefined}>
              <span className="fc-role">{c.role}</span>
              <span className="fc-name">{c.name}</span>
            </li>
          </Fragment>
        ))}
      </ul>
    </details>
  )
}
