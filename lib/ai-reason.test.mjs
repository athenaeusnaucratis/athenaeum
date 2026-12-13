// Cases for lib/ai-reason.mjs: the one-line reason an owner-only route may add
// to "The AI request failed", and the guard that keeps it off public routes.
// Errors are built with the real Anthropic SDK classes, as the routes see them.
// Run: node lib/ai-reason.test.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { APIError, APIConnectionError, APIConnectionTimeoutError } from '@anthropic-ai/sdk'
import { aiReason, exportedMethods } from './ai-reason.mjs'

let failed = 0
const show = v => JSON.stringify(v)
function eq(name, got, want) {
  if (show(got) !== show(want)) { failed++; console.log(`FAIL ${name}\n  got  ${show(got)}\n  want ${show(want)}`) }
}
function unsure(name, got) { console.log(`unsure  ${name} -> ${show(got)}`) }

const api = (status, type, message) =>
  APIError.generate(status, { type: 'error', error: { type, message }, request_id: 'req_011CTestRequestId' }, undefined, new Headers({ 'request-id': 'req_011CTestRequestId' }))

const CREDIT = 'Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.'

// ── must pass: the provider's own reason, with who said it and the status ──
eq('credit balance (400)', aiReason(api(400, 'invalid_request_error', CREDIT)), `${CREDIT} (Anthropic, HTTP 400)`)
eq('bad key (401)', aiReason(api(401, 'authentication_error', 'invalid x-api-key')), 'invalid x-api-key (Anthropic, HTTP 401)')
eq('rate limit (429)', aiReason(api(429, 'rate_limit_error', 'Number of request tokens has exceeded your per-minute rate limit')), 'Number of request tokens has exceeded your per-minute rate limit (Anthropic, HTTP 429)')
eq('overloaded (529)', aiReason(api(529, 'overloaded_error', 'Overloaded')), 'Overloaded (Anthropic, HTTP 529)')
eq('unknown model (404)', aiReason(api(404, 'not_found_error', 'model: claude-old-1')), 'model: claude-old-1 (Anthropic, HTTP 404)')
eq('no body (500)', aiReason(APIError.generate(500, undefined, undefined, new Headers())), 'no reason given (Anthropic, HTTP 500)')
eq('no connection', aiReason(new APIConnectionError({})), 'Connection error. (Anthropic did not answer)')
eq('timeout', aiReason(new APIConnectionTimeoutError()), 'Request timed out. (Anthropic did not answer)')
eq('our own parse error is shown as is', aiReason(new SyntaxError('Unexpected token } in JSON at position 12')), 'Unexpected token } in JSON at position 12')
eq('a thrown string', aiReason('Vision quota exceeded'), 'Vision quota exceeded')

// ── must fail: what never reaches the screen ──
eq('request id is not shown', /req_011/.test(aiReason(api(400, 'invalid_request_error', CREDIT))), false)
eq('an Anthropic key in the text is hidden', aiReason(new Error('bad key sk-ant-api03-AbCdEf_123-xyz given')), 'bad key <hidden> given')
eq('a Google key in a URL is hidden', aiReason(new Error('GET https://vision.googleapis.com/v1/images:annotate?key=AIzaSyA1b2C3d4E5f6 failed')), 'GET https://vision.googleapis.com/v1/images:annotate?key=<hidden> failed')
eq('a bare Google key is hidden', aiReason(new Error('key AIzaSyA1b2C3d4E5f6G7h8 rejected')), 'key <hidden> rejected')
eq('a bearer token is hidden', aiReason(new Error('sent Bearer eyJhbGciOi.abc.def')), 'sent Bearer <hidden>')
eq('near miss: "task-ant-colony" is not a key', aiReason(new Error('the task-ant-colony job')), 'the task-ant-colony job')
eq('near miss: "monkey=5" is not a key', aiReason(new Error('monkey=5')), 'monkey=5')
eq('database error: no reason (its text stays in the log)', aiReason({ code: '23505', message: 'duplicate key value violates unique constraint "books_pkey"', details: 'Key (id)=(1)' }), null)
eq('HTML from a gateway is reduced to text', aiReason(APIError.generate(502, '<html><body><h1>502 Bad Gateway</h1></body></html>', undefined, new Headers())), '502 Bad Gateway (Anthropic, HTTP 502)')
eq('line breaks and tabs become spaces', aiReason(new Error('line one\n\n\tline two')), 'line one line two')
const long = aiReason(new Error('x'.repeat(600)))
eq('long text is cut to 300 characters', [long.length, long.endsWith('…')], [300, true])
eq('null', aiReason(null), null)
eq('undefined', aiReason(undefined), null)
eq('empty message', aiReason(new Error('')), null)
eq('whitespace only', aiReason(new Error('  \n ')), null)

// ── the guard: a reason may only be sent by routes the proxy keeps to the owner ──
eq('POST only', exportedMethods('async function _POST() {}\nexport const POST = withRevalidate(_POST)'), ['POST'])
eq('function form', exportedMethods('export async function POST(request) {}\nexport async function DELETE() {}'), ['DELETE', 'POST'])
eq('GET is seen', exportedMethods('export async function GET() {}\nexport const PATCH = x'), ['GET', 'PATCH'])
eq('near miss: a helper named GETTER is not GET', exportedMethods('export function GETTER() {}\nexport const POST = x'), ['POST'])
eq('near miss: commented-out GET is not GET', exportedMethods('// export async function GET() {}\nexport const POST = x'), ['POST'])

function routeFiles(dir) {
  return readdirSync(dir).flatMap(n => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? routeFiles(p) : n === 'route.js' ? [p] : []
  })
}
const withReason = routeFiles('app/api').filter(f => /reason:\s*true/.test(readFileSync(f, 'utf8')))
const exposed = withReason.filter(f => exportedMethods(readFileSync(f, 'utf8')).some(m => m === 'GET' || m === 'HEAD'))
eq('no route that sends a reason answers GET or HEAD (public, not gated by proxy.js)', exposed, [])
console.log(`routes that send a reason: ${withReason.length}`)

// ── unsure ──
unsure('status 200 with an error body', aiReason(APIError.generate(200, { error: { message: 'odd' } }, undefined, new Headers())))
unsure('an error whose message is an object', aiReason(api(400, 'invalid_request_error', { field: 'max_tokens' })))

if (failed) { console.log(`${failed} failed`); process.exit(1) }
console.log('all passed')
