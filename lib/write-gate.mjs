// The write gate used by middleware.js. Every request to /api/ that is not a GET
// or HEAD needs the owner's session: 401 when signed out, 403 for any other
// account. Headers are taken but never consulted, so no header (cron, Bearer
// token or any other) opens the gate. Returns null to let the request through.
// Cases: lib/write-gate.test.mjs
import { isOwner } from './owner.mjs'

// Routes anyone may write to. None today; add a path prefix here to exempt it.
export const PUBLIC_WRITE_PATHS = []

export function writeGate({ method, pathname, user, ownerId = process.env.OWNER_USER_ID }) {
  const m = String(method || '').toUpperCase()
  if (m === 'GET' || m === 'HEAD') return null
  if (!String(pathname || '').startsWith('/api/')) return null
  if (PUBLIC_WRITE_PATHS.some(p => pathname.startsWith(p))) return null
  if (!user) return 401
  return isOwner(user, ownerId) ? null : 403
}
