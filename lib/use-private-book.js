'use client'

import { useEffect, useState } from 'react'
import { useIsOwner } from './use-owner'

// Loads a book's private fields (location, read_status) from the owner-only
// route GET /api/books/[id]/private, once the browser knows the owner is
// signed in. Returns null until they arrive, or if the request fails.
// Several components on one page share a single request per book.
// After a save, call privateBookChanged(bookId) so every user of the hook
// on the page loads the new values.

const pending = new Map()
const EVENT = 'private-book-changed'

function load(bookId) {
  if (!pending.has(bookId)) {
    const p = fetch(`/api/books/${bookId}/private`, { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null)
    pending.set(bookId, p)
    // Forget it once settled, so a later load fetches fresh values.
    p.finally(() => setTimeout(() => pending.delete(bookId), 0))
  }
  return pending.get(bookId)
}

export function privateBookChanged(bookId) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: bookId }))
}

export function usePrivateBook(bookId) {
  const isOwner = useIsOwner()
  const [fields, setFields] = useState(null)

  useEffect(() => {
    if (!isOwner || !bookId) return
    let active = true
    const refresh = () => load(bookId).then(data => { if (active) setFields(data) })
    const onChange = e => { if (e.detail === bookId) refresh() }
    refresh()
    window.addEventListener(EVENT, onChange)
    return () => { active = false; window.removeEventListener(EVENT, onChange) }
  }, [isOwner, bookId])

  return fields
}
