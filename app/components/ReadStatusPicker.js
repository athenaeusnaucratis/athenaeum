'use client'

import { useState } from 'react'
import { usePrivateBook } from '@/lib/use-private-book'

const STATUSES = ['unread', 'reading', 'read', 'reference']

// Read status is private, so it is not in the page sent to visitors. It is
// loaded from the owner-only route; the buttons stay disabled until it arrives.
export default function ReadStatusPicker({ bookId }) {
  const fields = usePrivateBook(bookId)
  const [chosen, setChosen] = useState(null) // the owner's click, until the page reloads
  const status = chosen ?? (fields ? (fields.read_status ?? 'unread') : null)

  async function handleChange(newStatus) {
    const previous = chosen
    setChosen(newStatus)
    const res = await fetch(`/api/books/${bookId}/read-status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus }),
    }).catch(() => null)
    if (!res?.ok) setChosen(previous)
  }

  return (
    <div className="rs-wrap">
      <p className="rs-label">Read Status</p>
      <div className="rs-options">
        {STATUSES.map(s => (
          <button
            key={s}
            className={`rs-btn${status === s ? ' active' : ''}`}
            disabled={status === null}
            onClick={() => handleChange(s)}
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  )
}
