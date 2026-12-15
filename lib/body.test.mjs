// Cases for readJson(request) (lib/body.mjs), written before it (audit 2026-12-15 code W10).
// 22 of 23 route handlers called request.json() with no catch: a broken body gave an unformatted 500.
// readJson returns { body } for a JSON object, else { error } holding a 400 Response.
// Run: node lib/body.test.mjs
import { readJson } from './body.mjs'

const req = body => new Request('http://localhost/api/x', { method: 'POST', body, headers: { 'Content-Type': 'application/json' } })
let bad = 0, n = 0
const check = async (group, name, raw, want) => {
  n++
  const r = await readJson(req(raw))
  let got
  if (r.error) got = { status: r.error.status, message: (await r.error.json()).error }
  else got = { body: r.body }
  const ok = want.status ? got.status === want.status && typeof got.message === 'string' : JSON.stringify(got.body) === JSON.stringify(want.body)
  if (!ok) bad++
  console.log(`${ok ? 'ok  ' : 'FAIL'} [${group}] ${name} -> ${JSON.stringify(got)}`)
}

// ── must pass
await check('pass', 'object', '{"a":1}', { body: { a: 1 } })
await check('pass', 'empty object', '{}', { body: {} })
await check('pass', 'nested', '{"ids":["x","y"],"n":{"k":null}}', { body: { ids: ['x', 'y'], n: { k: null } } })
await check('pass', 'unicode', '{"name":"Melceü’t-Tabbâhîn"}', { body: { name: 'Melceü’t-Tabbâhîn' } })

// ── must fail: 400, not a crash
await check('fail', 'broken JSON', '{"a":', { status: 400 })
await check('fail', 'empty body', '', { status: 400 })
await check('fail', 'null', 'null', { status: 400 })
await check('fail', 'array', '[1,2]', { status: 400 })
await check('fail', 'number', '42', { status: 400 })
await check('fail', 'string', '"hello"', { status: 400 })
await check('fail', 'true', 'true', { status: 400 })
await check('fail', 'plain text', 'name=x', { status: 400 })

console.log(`\n${n - bad}/${n} passed`)
process.exit(bad ? 1 : 0)
