// What /auth/confirm (app/auth/confirm/route.js) accepts from an emailed link.
// Only password-recovery links are taken; the site has no sign-up, magic-link
// or email-change flow. Cases: lib/auth-link.test.mjs

const BASE = 'https://site.invalid'

// A path on this site to go to after the link is used, or '/' for anything
// else. Refuses other sites, '//host' and '/\host' (browsers read both as
// another host), control characters (browsers drop tabs and newlines, which
// can turn '/\t/host' into '//host') and anything over 512 characters.
export function safeNext(raw) {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 512) return '/'
  if (raw[0] !== '/') return '/'
  if (raw[1] === '/' || raw[1] === '\\') return '/'
  if (/[\u0000-\u001f\u007f\\]/.test(raw)) return '/'
  let u
  try { u = new URL(raw, BASE) } catch { return '/' }
  if (u.origin !== BASE) return '/'
  return raw
}

const TOKEN = /^[A-Za-z0-9_-]{1,512}$/

// { kind: 'otp', tokenHash, type, next } for a recovery token link,
// { kind: 'code', code, next } for a same-browser PKCE link,
// { kind: 'bad', next } for anything else.
export function readConfirm(url) {
  let u
  try { u = new URL(url) } catch { return { kind: 'bad', next: '/' } }
  const p = u.searchParams
  const next = safeNext(p.get('next'))
  const tokenHash = p.get('token_hash')
  const type = p.get('type')
  if (tokenHash !== null || type !== null) {
    if (type === 'recovery' && tokenHash && TOKEN.test(tokenHash)) return { kind: 'otp', tokenHash, type, next }
    return { kind: 'bad', next }
  }
  const code = p.get('code')
  if (code && TOKEN.test(code)) return { kind: 'code', code, next }
  return { kind: 'bad', next }
}
