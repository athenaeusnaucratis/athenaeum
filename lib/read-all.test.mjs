// Cases for lib/read-all.mjs: read every row of a query in pages, past the
// server's 1000-row cap. Written before read-all.mjs.
// Run: node lib/read-all.test.mjs
import { readAll } from './read-all.mjs'

let failed = 0
const show = v => JSON.stringify(v)
function eq(name, got, want) {
  if (show(got) !== show(want)) { failed++; console.log(`FAIL ${name}\n  got  ${show(got)}\n  want ${show(want)}`) }
}
function unsure(name, got) { console.log(`unsure  ${name} -> ${show(got)}`) }

// A fake query builder over `total` rows with a server cap. Each build() is a
// fresh builder; .range(a, b) resolves like Supabase: { data, error }.
function fake(total, { cap = 1000, failOnCall = null, nullData = false } = {}) {
  const calls = []
  const build = () => ({
    range(a, b) {
      calls.push([a, b])
      if (failOnCall === calls.length) return Promise.resolve({ data: null, error: { message: 'boom', code: 'X' } })
      if (nullData) return Promise.resolve({ data: null, error: null })
      const end = Math.min(b, a + cap - 1, total - 1)
      const data = []
      for (let i = a; i <= end; i++) data.push({ i })
      return Promise.resolve({ data, error: null })
    },
  })
  return { build, calls }
}
const ids = r => r.data && [r.data.length, r.data[0]?.i ?? null, r.data.at(-1)?.i ?? null]

// ── must pass ──
{ const f = fake(0); const r = await readAll(f.build); eq('0 rows: empty list', ids(r), [0, null, null]); eq('0 rows: one request', f.calls.length, 1) }
{ const f = fake(555); const r = await readAll(f.build); eq('555 rows, one page', ids(r), [555, 0, 554]); eq('555 rows: a second, empty request confirms the end', f.calls, [[0, 999], [555, 1554]]) }
{ const f = fake(999); const r = await readAll(f.build); eq('999 rows', ids(r), [999, 0, 998]) }
{ const f = fake(1000); const r = await readAll(f.build); eq('exactly 1000 rows', ids(r), [1000, 0, 999]); eq('1000 rows: second request comes back empty', f.calls, [[0, 999], [1000, 1999]]) }
{ const f = fake(1001); const r = await readAll(f.build); eq('1001 rows: the 1001st is kept', ids(r), [1001, 0, 1000]) }
{ const f = fake(2500); const r = await readAll(f.build); eq('2500 rows, three pages', ids(r), [2500, 0, 2499]); eq('2500 rows: ranges', f.calls, [[0, 999], [1000, 1999], [2000, 2999], [2500, 3499]]) }
{ const f = fake(1200); const r = await readAll(f.build); eq('no error on success', r.error, null) }
{ const f = fake(30); const r = await readAll(f.build, { pageSize: 10 }); eq('page size 10 over 30 rows', ids(r), [30, 0, 29]); eq('page size 10: four requests', f.calls.length, 4) }

// ── must fail (an error, never a short list) ──
{ const f = fake(1500, { failOnCall: 2 }); const r = await readAll(f.build); eq('error on page 2: no partial data', r.data, null); eq('error on page 2: error passed on', r.error?.message, 'boom') }
{ const f = fake(100, { failOnCall: 1 }); const r = await readAll(f.build); eq('error on page 1', [r.data, r.error?.code], [null, 'X']) }
{ const f = fake(5000); const r = await readAll(f.build, { maxPages: 3 }); eq('more rows than maxPages allows: error', [r.data, r.error?.code], [null, 'TOO_MANY_ROWS']) }
{ const f = fake(5000); const r = await readAll(f.build, { maxPages: 3 }); eq('maxPages: stops after 3 requests', f.calls.length, 3) }
// near miss: a server cap below the page size must not end the read early
{ const f = fake(1300, { cap: 500 }); const r = await readAll(f.build); eq('near miss: server cap 500 below page size 1000', ids(r), [1300, 0, 1299]) }
{ const f = fake(1000, { cap: 500 }); const r = await readAll(f.build); eq('near miss: cap 500, exactly 1000 rows', ids(r), [1000, 0, 999]) }
eq('build that is not a function', (await readAll(null)).error?.code, 'BAD_QUERY')

// ── unsure ──
{ const f = fake(0, { nullData: true }); unsure('data null with no error reads as empty', await readAll(f.build)) }

console.log(failed ? `${failed} failed` : 'all passed')
if (failed) process.exitCode = 1
