'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import Link from 'next/link'
import { parentOf } from '@/lib/back-target.mjs'

// "← Back" under the nav on every page but home.
// If this tab has already visited another page of the site, it goes back in history (so the
// visitor lands where they were, scroll and page number included). If the visitor arrived
// straight on this page (a shared link, a search result), it goes up to the parent page instead.
const KEY = 'ad:trail'

// The trail lives in sessionStorage; components read "has history" from it as an
// external store, and the effect below notifies them after updating it.
const listeners = new Set()
const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn) }
const readHasHistory = () => {
  try { return JSON.parse(sessionStorage.getItem(KEY) || '[]').length > 1 } catch { return false }
}

export default function BackLink() {
  const pathname = usePathname()
  const router = useRouter()
  const hasHistory = useSyncExternalStore(subscribe, readHasHistory, () => false)

  useEffect(() => {
    let trail = []
    try { trail = JSON.parse(sessionStorage.getItem(KEY) || '[]') } catch { /* unreadable trail: start a new one */ }
    // Going back pops the page we left; anything else pushes the new page.
    if (trail.at(-2) === pathname) trail.pop()
    else if (trail.at(-1) !== pathname) trail.push(pathname)
    trail = trail.slice(-50)
    try { sessionStorage.setItem(KEY, JSON.stringify(trail)) } catch { /* storage blocked or full: the trail is not kept */ }
    listeners.forEach(fn => fn())
  }, [pathname])

  if (pathname === '/') return null
  const parent = parentOf(pathname)

  return (
    <div className="backbar">
      <style>{`
        .backbar { padding: .9rem 5rem 0; position: relative; z-index: 5; }
        .backbar-link { font-family: var(--mono); font-size: var(--text-min); letter-spacing: .14em; text-transform: uppercase;
          color: var(--muted); text-decoration: none; background: none; border: 0; padding: .3rem 0; cursor: pointer;
          transition: color .15s; }
        .backbar-link:hover { color: var(--coral); }
        .backbar-link span { display: inline-block; transition: transform .15s; }
        .backbar-link:hover span { transform: translateX(-3px); }
        @media (max-width: 900px) { .backbar { padding: .8rem 1.25rem 0; } }
      `}</style>
      {hasHistory ? (
        <button type="button" className="backbar-link" onClick={() => router.back()}><span>←</span> Back</button>
      ) : (
        <Link href={parent.href} className="backbar-link"><span>←</span> {parent.label}</Link>
      )}
    </div>
  )
}
