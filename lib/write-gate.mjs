// The gate used by proxy.js.
// - Every request to /api/ that is not a GET or HEAD needs the owner's session.
// - Reads under OWNER_ONLY_READ_PATHS need it too.
// 401 when signed out, 403 for any other account, 'aal2' when the owner has set
// up an authenticator but this session has not given its code, null to let the
// request through.
// Headers are taken but never consulted, so no header (cron, Bearer token or any
// other) opens the gate.
// Cases: lib/write-gate.test.mjs
import { isOwner } from './owner.mjs'

// Routes anyone may write to. None today; add a path prefix here to exempt it.
export const PUBLIC_WRITE_PATHS = []

// API reads only the owner may make. /api/isbn/ looks books up on Google Books and
// Open Library on the caller's behalf; only the owner's Add page uses it.
// /api/stats/value is the collection's total value, shown only on the owner's home
// page (valuations of single books are public).
export const OWNER_ONLY_READ_PATHS = ['/api/isbn/', '/api/stats/value']

const isRead = method => {
  const m = String(method || '').toUpperCase()
  return m === 'GET' || m === 'HEAD'
}

// Does this request need the signed-in user checked at all?
export function needsSession({ method, pathname }) {
  const path = String(pathname || '')
  if (!path.startsWith('/api/')) return false
  if (isRead(method)) return OWNER_ONLY_READ_PATHS.some(p => path.startsWith(p))
  return !PUBLIC_WRITE_PATHS.some(p => path.startsWith(p))
}

// Has the user finished setting up an authenticator app? (user.factors from getUser)
export const hasVerifiedFactor = user =>
  Array.isArray(user?.factors) && user.factors.some(f => f?.status === 'verified')

// aal: the session's assurance level, 'aal1' (password) or 'aal2' (password and code).
// Once the owner has a verified factor, the password alone is not enough: 'aal2'
// is returned and proxy.js asks for the code. Before that, setting one up must work.
// The owner check itself, for the proxy and for the owner-only pages and routes
// (lib/supabase-server.js ownerAccess): null | 401 | 403 | 'aal2'.
export function ownerCheck({ user, aal, ownerId = process.env.OWNER_USER_ID }) {
  if (!user) return 401
  if (!isOwner(user, ownerId)) return 403
  if (hasVerifiedFactor(user) && aal !== 'aal2') return 'aal2'
  return null
}

export function writeGate({ method, pathname, user, aal, ownerId = process.env.OWNER_USER_ID }) {
  if (!needsSession({ method, pathname })) return null
  return ownerCheck({ user, aal, ownerId })
}
