// One short line saying why an AI request failed, for owner-only routes:
// errorResponse(..., { reason: true }) adds it to "The AI request failed".
// Anthropic SDK errors give the provider's own message and HTTP status; the
// request id, keys and tokens are left out, and database errors give nothing
// (their text stays in the server log). Public routes never send a reason:
// lib/ai-reason.test.mjs fails if a route that answers GET uses reason: true.
// Cases: lib/ai-reason.test.mjs

const MAX = 300

function clean(text) {
  if (typeof text !== 'string') return null
  const s = text
    .replace(/<[^>]*>/g, ' ')
    .replace(/\b(key|api_key|apikey|token|access_token)=[^&\s]+/gi, '$1=<hidden>')
    .replace(/\bsk-ant-[A-Za-z0-9_-]+/g, '<hidden>')
    .replace(/\bAIza[0-9A-Za-z_-]{10,}/g, '<hidden>')
    .replace(/\bBearer\s+\S+/g, 'Bearer <hidden>')
    .replace(/\s+/g, ' ')
    .trim()
  return s || null
}

function cap(s) {
  return s.length > MAX ? s.slice(0, MAX - 1) + '…' : s
}

// Postgres (5 characters) and PostgREST error codes.
const DB_CODE = /^([0-9A-Z]{5}|PGRST\d+)$/

export function aiReason(err) {
  if (err == null) return null
  if (typeof err !== 'object') { const s = clean(String(err)); return s && cap(s) }
  if (typeof err.code === 'string' && DB_CODE.test(err.code) && err.status === undefined) return null

  // Anthropic SDK errors carry status, headers and the response body (error).
  const fromSdk = 'status' in err && 'headers' in err && 'error' in err
  if (fromSdk && typeof err.status === 'number') {
    const body = err.error
    const text = typeof body?.error?.message === 'string' ? body.error.message
      : typeof body === 'string' ? body
      : null
    return cap(`${clean(text) ?? 'no reason given'} (Anthropic, HTTP ${err.status})`)
  }
  if (fromSdk) return cap(`${clean(err.message) ?? 'no answer'} (Anthropic did not answer)`)

  const s = clean(err.message)
  return s && cap(s)
}

// The HTTP methods a route file exports, sorted. Comments are ignored.
export function exportedMethods(source) {
  const code = String(source).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
  const found = new Set()
  for (const m of code.matchAll(/^\s*export\s+(?:async\s+)?(?:function|const|let|var)\s+(GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)\b/gm)) found.add(m[1])
  for (const m of code.matchAll(/export\s*\{([^}]*)\}/g)) {
    for (const part of m[1].split(',')) {
      const name = part.trim().split(/\s+as\s+/).pop()
      if (/^(GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)$/.test(name)) found.add(name)
    }
  }
  return [...found].sort()
}
