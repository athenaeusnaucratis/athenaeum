// The Content-Security-Policy header (next.config.mjs). Cases: lib/csp.test.mjs
//
// Inline scripts and styles are allowed because Next and the pages use them.
// The stronger version, a nonce per response in place of 'unsafe-inline', makes
// every page render per request: the cached (ISR) pages would stop being cached.
// Images come from many hosts (covers, chef photos), so any https image is allowed.
// The browser talks to one other host: the Supabase project this build uses.

// The host of an https Supabase URL, or null. Only letters, digits, dots and
// hyphens get through, so the value cannot break out of the header.
export function supabaseHost(url) {
  let u
  try { u = new URL(String(url ?? '')) } catch { return null }
  if (u.protocol !== 'https:' || u.port) return null
  return /^[a-z0-9.-]+$/i.test(u.hostname) ? u.hostname : null
}

export function buildCsp(supabaseUrl) {
  const host = supabaseHost(supabaseUrl)
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    host ? `connect-src 'self' https://${host} wss://${host}` : "connect-src 'self'",
    "media-src 'self' blob:",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ')
}
