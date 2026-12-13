'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { fetchJson } from '@/lib/read-json.mjs'

export default function DeleteChefButton({ chefId, chefName }) {
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)

  async function handleDelete() {
    setDeleting(true)
    const { ok, json } = await fetchJson(`/api/chefs/${chefId}`, { method: 'DELETE' })
    setDeleting(false)
    if (ok) router.push('/chefs')
    else alert(json.error || 'The chef could not be deleted.')
  }

  if (!confirming) {
    return (
      <button onClick={() => setConfirming(true)} style={{
        fontFamily: 'var(--mono)', fontSize: 'var(--text-min)', letterSpacing: '0.08em',
        textTransform: 'uppercase', color: 'var(--muted)', background: 'transparent',
        border: '1px solid var(--rule)', padding: '0.45rem 0.9rem', cursor: 'pointer',
      }}>
        Delete Chef
      </button>
    )
  }

  return (
    <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
      <span style={{ fontFamily: 'var(--mono)', fontSize: 'var(--text-min)', color: 'var(--muted)' }}>
        Delete “{chefName}”?
      </span>
      <button onClick={handleDelete} disabled={deleting} style={{
        fontFamily: 'var(--mono)', fontSize: 'var(--text-min)', color: 'var(--parchment)',
        background: 'var(--coral)', border: 'none', padding: '0.35rem 0.7rem', cursor: 'pointer',
      }}>{deleting ? 'Deleting…' : 'Yes, delete'}</button>
      <button onClick={() => setConfirming(false)} style={{
        fontFamily: 'var(--mono)', fontSize: 'var(--text-min)', color: 'var(--muted)',
        background: 'transparent', border: 'none', cursor: 'pointer',
      }}>Cancel</button>
    </div>
  )
}
