// Cases for lib/api-error.mjs: the status chosen for a database error, and the
// response body (a short message, never the database's own text).
// Run: node lib/api-error.test.mjs
import { statusFor, errorResponse, PLAIN } from './api-error.mjs'

let failed = 0
const show = v => JSON.stringify(v)
function eq(name, got, want) {
  if (show(got) !== show(want)) { failed++; console.log(`FAIL ${name}\n  got  ${show(got)}\n  want ${show(want)}`) }
}
function unsure(name, got) { console.log(`unsure  ${name} -> ${show(got)}`) }

const pg = (code, extra = {}) => ({ code, message: `db said ${code}`, details: 'Key (id)=(1) secret detail', hint: 'a hint', ...extra })

// ── must pass: codes with a known meaning ──
eq('P0002 not found', statusFor(pg('P0002')), 404)
eq('23505 duplicate', statusFor(pg('23505')), 409)
eq('23503 still referenced', statusFor(pg('23503')), 409)
eq('22004 null value', statusFor(pg('22004')), 400)
eq('22023 invalid value', statusFor(pg('22023')), 400)
eq('22P02 bad text for a uuid or number', statusFor(pg('22P02')), 400)
eq('23502 missing required column', statusFor(pg('23502')), 400)
eq('23514 check constraint', statusFor(pg('23514')), 400)
eq('42501 permission denied', statusFor(pg('42501')), 403)
eq('PGRST116 with no row', statusFor(pg('PGRST116', { details: 'The result contains 0 rows' })), 404)

// ── must fail: anything else is a server error ──
eq('no error object', statusFor(null), 500)
eq('a plain JS Error', statusFor(new Error('boom')), 500)
eq('P0001 generic raise', statusFor(pg('P0001')), 500)
eq('42P01 missing table (our bug)', statusFor(pg('42P01')), 500)
eq('PGRST100 bad query (our bug)', statusFor(pg('PGRST100')), 500)
eq('near miss: 2350', statusFor(pg('2350')), 500)
eq('near miss: 23505x', statusFor(pg('23505x')), 500)
eq('near miss: leading space', statusFor(pg(' 23505')), 500)
eq('near miss: lowercase p0002', statusFor(pg('p0002')), 500)
eq('near miss: code as a number', statusFor(pg(23505)), 500)
eq('PGRST116 with 2 rows is not "not found"', statusFor(pg('PGRST116', { details: 'The result contains 2 rows' })), 500)
eq('PGRST116 with 10 rows is not "not found"', statusFor(pg('PGRST116', { details: 'The result contains 10 rows' })), 500)

// ── the response ──
const logged = []
const realError = console.error
console.error = (...a) => logged.push(a.map(String).join(' '))
const r1 = errorResponse('/api/test', pg('23505'))
const r2 = errorResponse('/api/test', new Error('Anthropic: credit balance too low'), { status: 502, message: 'The AI request failed' })
const r3 = errorResponse('/api/test', pg('XX000'))
console.error = realError
const b1 = await r1.json(), b2 = await r2.json(), b3 = await r3.json()

eq('duplicate: status and plain body', [r1.status, b1], [409, { error: PLAIN[409] }])
eq('override: status and message win', [r2.status, b2], [502, { error: 'The AI request failed' }])
eq('unknown code: 500 and plain body', [r3.status, b3], [500, { error: PLAIN[500] }])
eq('body never carries the database text, details or hint',
  [b1, b2, b3].some(b => /db said|secret detail|a hint|credit balance/.test(JSON.stringify(b))), false)
eq('one log line per error', logged.length, 3)
eq('the log keeps the detail', [/db said 23505/.test(logged[0]), /secret detail/.test(logged[0]), /credit balance/.test(logged[1])], [true, true, true])
eq('every status used has a message', [400, 403, 404, 409, 500, 502, 503].every(s => typeof PLAIN[s] === 'string'), true)

// ── reason: true (owner-only AI routes; lib/ai-reason.mjs) ──
const { APIError } = await import('@anthropic-ai/sdk')
const credit = APIError.generate(400, { type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low.' }, request_id: 'req_1' }, undefined, new Headers())
console.error = () => {}
const r4 = errorResponse('/api/test', credit, { status: 502, message: 'The AI request failed', reason: true })
const r5 = errorResponse('/api/test', credit, { status: 502, message: 'The AI request failed' })
const r6 = errorResponse('/api/test', pg('23505'), { reason: true })
const r7 = errorResponse('/api/test', new Error('sk-ant-api03-secretsecret leaked'), { status: 502, message: 'The AI request failed', reason: true })
console.error = realError
eq('reason: true adds the provider reason', [r4.status, await r4.json()], [502, { error: 'The AI request failed: Your credit balance is too low. (Anthropic, HTTP 400)' }])
eq('without reason: the short message only', await r5.json(), { error: 'The AI request failed' })
eq('reason: true on a database error adds nothing', await r6.json(), { error: PLAIN[409] })
eq('reason: true never shows a key', /secretsecret/.test(JSON.stringify(await r7.json())), false)

// ── unsure ──
unsure('PGRST116 with no details', statusFor(pg('PGRST116', { details: undefined })))
unsure('40001 serialization failure (could be retried)', statusFor(pg('40001')))

if (failed) { console.log(`${failed} failed`); process.exit(1) }
console.log('all passed')
