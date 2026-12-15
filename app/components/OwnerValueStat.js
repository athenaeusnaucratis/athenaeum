'use client'

import { useEffect, useState } from 'react'

// The home page's "Estimated value" tile. The total is not in the cached page;
// it is fetched from the owner-only /api/stats/value after the page arrives.
// Render it inside <OwnerOnly> so visitors never make the request.
export default function OwnerValueStat({ index = '02' }) {
  const [total, setTotal] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    fetch('/api/stats/value', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(d => { if (active) setTotal(Number(d.totalValue) || 0) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [])

  const shown = failed ? '—' : total === null ? '…' : Math.round(total).toLocaleString()
  return (
    <div className="stat-cell" data-index={index}>
      <div className="stat-value">{!failed && total !== null && <span className="accent">$</span>}{shown}</div>
      <div className="stat-label">Estimated value</div>
    </div>
  )
}
