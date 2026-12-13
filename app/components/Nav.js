'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useState } from 'react'
import { useIsOwner } from '@/lib/use-owner'

// Below 1280px the links do not fit on one row (they need about 1,130px for a
// visitor, more for the owner), so they fold behind a Menu button. The styles,
// including the breakpoint, are in PageShell.js.
export default function Nav({ active }) {
  const user = useIsOwner()
  const pathname = usePathname()
  const menuId = useId()
  // The menu remembers the page it was opened on, so moving to another page
  // closes it without an effect.
  const [openOn, setOpenOn] = useState(null)
  const open = openOn === pathname
  const setOpen = value => setOpenOn(value ? pathname : null)

  // Escape closes it.
  useEffect(() => {
    if (!open) return
    const onKey = e => { if (e.key === 'Escape') setOpenOn(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const publicLinks = [
    { href: '/', label: 'Home' },
    { href: '/collection', label: 'Books' },
    { href: '/antiquarian', label: 'Antiquarian' },
    { href: '/authors', label: 'Authors' },
    { href: '/chefs', label: 'Chefs' },
    { href: '/publishers', label: 'Publishers' },
    { href: '/genre', label: 'Category' },
    { href: '/language', label: 'Language' },
    { href: '/collections', label: 'Collections' },
  ]
  const adminLink = { href: '/admin', label: 'Admin' }
  const links = user ? [...publicLinks, adminLink] : publicLinks

  // Shown at the right of the bar on wide screens, and as the last item of the
  // menu on narrow ones (CSS hides whichever copy does not apply).
  const auth = where => user ? (
    <form action="/auth/signout" method="post" className={`nav-auth nav-auth-${where}`}>
      <button type="submit" className="nav-link nav-signout">Sign out</button>
    </form>
  ) : (
    <Link href="/login" className={`nav-link nav-auth nav-auth-${where}`}>Sign in</Link>
  )

  return (
    <nav className="nav-bar" aria-label="Main">
      <Link href="/" className="nav-logo">
        Athenaeum <em>Deipnon</em>
      </Link>
      {user && <Link href="/add" className="nav-add">+ ADD</Link>}
      <div id={menuId} className={`nav-links${open ? ' open' : ''}`}>
        {links.map(l => (
          <Link
            key={l.href}
            href={l.href}
            className={`nav-link${active === l.href ? ' active' : ''}`}
            aria-current={active === l.href ? 'page' : undefined}
            onClick={() => setOpen(false)}
          >
            {l.label}
          </Link>
        ))}
        {auth('menu')}
      </div>
      {auth('bar')}
      <button
        type="button"
        className="nav-menu-btn"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen(!open)}
      >
        {open ? 'Close' : 'Menu'}
      </button>
    </nav>
  )
}
