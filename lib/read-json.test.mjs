// Cases for lib/read-json.mjs: read a fetch() reply as JSON without throwing.
// A page that awaits res.json() on an HTML error page (Vercel 502/504, a 413
// body-too-large page) throws, and any "Saving…" flag set before it never clears.
// Run: node lib/read-json.test.mjs
import { readJson, fetchJson } from './read-json.mjs'

let failed = 0
const show = v => JSON.stringify(v)
function eq(name, got, want) {
  if (show(got) !== show(want)) { failed++; console.log(`FAIL ${name}\n  got  ${show(got)}\n  want ${show(want)}`) }
}
function unsure(name, got) { console.log(`unsure  ${name} -> ${show(got)}`) }

const reply = (body, status = 200) => new Response(body, { status })
const UNREADABLE = { error: 'The server sent a reply this page could not read.' }
const failedWith = status => ({ error: `The server could not finish the request (HTTP ${status}).` })

// ── must pass: JSON objects and arrays come back as they are ──
eq('200 object', await readJson(reply('{"a":1}')), { a: 1 })
eq('201 created id', await readJson(reply('{"id":"u1"}', 201)), { id: 'u1' })
eq('200 empty array (price history)', await readJson(reply('[]')), [])
eq('200 array of rows', await readJson(reply('[{"x":1},{"x":2}]')), [{ x: 1 }, { x: 2 }])
eq('400 with our error message', await readJson(reply('{"error":"Name is required"}', 400)), { error: 'Name is required' })
eq('409 duplicate keeps every field', await readJson(reply('{"error":"dup","duplicate_id":"b1"}', 409)), { error: 'dup', duplicate_id: 'b1' })
eq('500 with our short message', await readJson(reply('{"error":"Something went wrong."}', 500)), { error: 'Something went wrong.' })
eq('whitespace around the JSON', await readJson(reply('\n  {"ok":true}\n')), { ok: true })
eq('UTF-8 byte-order mark', await readJson(reply('\uFEFF{"ok":true}')), { ok: true })
eq('accented text survives', await readJson(reply('{"name":"Escoffier, Auguste — Ma cuisine"}')), { name: 'Escoffier, Auguste — Ma cuisine' })

// ── must fail: anything that is not a JSON object or array becomes { error } ──
eq('502 HTML error page', await readJson(reply('<!DOCTYPE html><html><body>Bad gateway</body></html>', 502)), failedWith(502))
eq('504 plain-text timeout', await readJson(reply('An error occurred with your deployment\n\nFUNCTION_INVOCATION_TIMEOUT', 504)), failedWith(504))
eq('413 body too large', await readJson(reply('Request Entity Too Large', 413)), failedWith(413))
eq('500 empty body', await readJson(reply('', 500)), failedWith(500))
eq('200 empty body', await readJson(reply('')), UNREADABLE)
eq('200 truncated JSON', await readJson(reply('{"a":')), UNREADABLE)
eq('200 HTML (a page, not an API reply)', await readJson(reply('<html>Sign in</html>')), UNREADABLE)
eq('near miss: JSON null', await readJson(reply('null')), UNREADABLE)
eq('near miss: JSON string', await readJson(reply('"Saved"')), UNREADABLE)
eq('near miss: JSON number', await readJson(reply('42')), UNREADABLE)
eq('near miss: JSON true', await readJson(reply('true')), UNREADABLE)
eq('near miss: starts with { but is not JSON', await readJson(reply('{oops}')), UNREADABLE)
eq('near miss: 404 with a JSON string body', await readJson(reply('"Not found"', 404)), failedWith(404))
const broken = new Response(new ReadableStream({ start(c) { c.error(new Error('connection reset')) } }), { status: 200 })
eq('body stream breaks halfway', await readJson(broken), UNREADABLE)

// ── unsure: no route sends these today ──
unsure('204 No Content', await readJson(new Response(null, { status: 204 })))
unsure('302 followed to an HTML sign-in page (status 200)', await readJson(reply('<html>login</html>')))

// ── fetchJson: fetch + readJson, never throws (network failure included) ──
const realFetch = globalThis.fetch
const OFFLINE = { error: 'Could not reach the server. Check the connection and try again.' }
const pick = ({ ok, status, json }) => ({ ok, status, json })
let seen = null
globalThis.fetch = async (url, opts) => { seen = [url, opts?.method]; return reply('{"id":"c1"}', 201) }
eq('fetchJson: 201 passes through', pick(await fetchJson('/api/chefs', { method: 'POST' })), { ok: true, status: 201, json: { id: 'c1' } })
eq('fetchJson: url and options reach fetch', seen, ['/api/chefs', 'POST'])
globalThis.fetch = async () => reply('<html>502</html>', 502)
eq('fetchJson: HTML error page', pick(await fetchJson('/x')), { ok: false, status: 502, json: failedWith(502) })
globalThis.fetch = async () => reply('{"error":"dup","duplicate_id":"b1"}', 409)
eq('fetchJson: 409 keeps the body', pick(await fetchJson('/x')), { ok: false, status: 409, json: { error: 'dup', duplicate_id: 'b1' } })
globalThis.fetch = async () => { throw new TypeError('Failed to fetch') }
eq('fetchJson: offline', pick(await fetchJson('/x')), { ok: false, status: 0, json: OFFLINE })
globalThis.fetch = async () => { throw new DOMException('The operation was aborted.', 'AbortError') }
eq('fetchJson: aborted request', pick(await fetchJson('/x')), { ok: false, status: 0, json: OFFLINE })
globalThis.fetch = async () => reply('[]')
eq('near miss: 200 empty array is ok, not an error', pick(await fetchJson('/x')), { ok: true, status: 200, json: [] })
globalThis.fetch = realFetch

console.log(failed ? `${failed} failed` : 'all passed')
if (failed) process.exitCode = 1
