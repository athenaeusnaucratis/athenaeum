// One way for API routes to report a failure: log the detail on the server
// (Vercel function logs) and send the caller a short message. The database's
// own text, details and hints never go into the response.
// Owner-only AI routes may pass reason: true to add the provider's own short
// reason (lib/ai-reason.mjs), e.g. "The AI request failed: Overloaded
// (Anthropic, HTTP 529)". Database errors never add one.
// Cases: lib/api-error.test.mjs
import { aiReason } from './ai-reason.mjs'

export const PLAIN = {
  400: 'The request was not valid',
  403: 'Not allowed',
  404: 'Not found',
  409: 'That conflicts with an existing record',
  500: 'Something went wrong',
  502: 'An outside service did not answer',
  503: 'The database is not available just now',
}

// Postgres and PostgREST error codes with a meaning the caller can act on.
const BY_CODE = {
  P0002: 404, // raised by our functions: no such row
  23505: 409, // unique violation
  23503: 409, // still referenced by another row
  22004: 400, // null where a value is required (our functions)
  22023: 400, // invalid value (our functions)
  '22P02': 400, // text that is not a valid uuid, number, ...
  23502: 400, // not-null column left empty
  23514: 400, // check constraint
  42501: 403, // permission denied
}

export function statusFor(err) {
  const code = err?.code
  if (typeof code !== 'string') return 500
  if (code === 'PGRST116') return /\b0 rows\b/.test(String(err.details ?? '')) ? 404 : 500
  return Object.hasOwn(BY_CODE, code) ? BY_CODE[code] : 500
}

export function errorResponse(where, err, { status, message, reason = false } = {}) {
  const s = status ?? statusFor(err)
  console.error(where, err?.code ?? '', err?.message ?? String(err), err?.details ?? '', err?.hint ?? '')
  const base = message ?? PLAIN[s] ?? PLAIN[500]
  const why = reason ? aiReason(err) : null
  return Response.json({ error: why ? `${base}: ${why}` : base }, { status: s })
}
