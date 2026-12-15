// Cases for lib/read-result.mjs, written before it (2026-12-15). Run: node lib/read-result.test.mjs
// Cached pages must not render a failed read as an empty list or a 404: ISR would keep
// that page for up to an hour. A thrown error is not cached; the last good page stays.
//   readList(result, what): the rows, or [] when there are none; throws ReadError on any error.
//   readOne(result, what):  the row, or null when there is none. A malformed id (22P02) or
//                           .single() finding no row (PGRST116) also mean "none". Any other error throws.
import { readList, readOne, ReadError } from './read-result.mjs'

let fails = 0
const show = v => (v instanceof Error ? `throws ${v.constructor.name}` : JSON.stringify(v))
const run = fn => { try { return fn() } catch (e) { return e } }
const eq = (name, fn, want) => {
  const got = run(fn)
  const ok = want === 'throws' ? got instanceof ReadError : JSON.stringify(got) === JSON.stringify(want)
  if (!ok) fails++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  got ${show(got)} want ${want === 'throws' ? 'throws ReadError' : JSON.stringify(want)}`}`)
}
const err = (code, message = 'database said something') => ({ code, message, details: null, hint: null })

// must pass: a successful read
eq('list rows', () => readList({ data: [1, 2], error: null }, 'books'), [1, 2])
eq('list empty', () => readList({ data: [], error: null }, 'books'), [])
eq('list null data, no error', () => readList({ data: null, error: null }, 'books'), [])
eq('list without an error key', () => readList({ data: [1] }, 'books'), [1])
eq('one row', () => readOne({ data: { id: 'a' }, error: null }, 'book'), { id: 'a' })
eq('one: no row (maybeSingle)', () => readOne({ data: null, error: null }, 'book'), null)
eq('one: malformed id is not found', () => readOne({ data: null, error: err('22P02') }, 'book'), null)
eq('one: .single() found no row', () => readOne({ data: null, error: err('PGRST116') }, 'book'), null)
eq('one without an error key', () => readOne({ data: { id: 'b' } }, 'book'), { id: 'b' })

// must fail: the read failed, so throw
eq('list: statement timeout', () => readList({ data: null, error: err('57014') }, 'books'), 'throws')
eq('list: malformed input is still an error for a list', () => readList({ data: null, error: err('22P02') }, 'books'), 'throws')
eq('list: PGRST116 is still an error for a list', () => readList({ data: null, error: err('PGRST116') }, 'books'), 'throws')
eq('list: error and data both set', () => readList({ data: [1], error: err('57014') }, 'books'), 'throws')
eq('list: no result at all', () => readList(undefined, 'books'), 'throws')
eq('one: JWT expired', () => readOne({ data: null, error: err('PGRST301') }, 'book'), 'throws')
eq('one: connection failure', () => readOne({ data: null, error: err('08006') }, 'book'), 'throws')
eq('one: fetch failed, empty code', () => readOne({ data: null, error: err('', 'TypeError: fetch failed') }, 'book'), 'throws')
eq('one: error without a code', () => readOne({ data: null, error: { message: 'x' } }, 'book'), 'throws')
eq('one: no result at all', () => readOne(null, 'book'), 'throws')
eq('one: near-miss code in lower case', () => readOne({ data: null, error: err('22p02') }, 'book'), 'throws')
eq('one: near-miss code with a space', () => readOne({ data: null, error: err('PGRST116 ') }, 'book'), 'throws')
eq('the message names what, not the database text', () => run(() => readList({ data: null, error: err('57014', 'canceling statement due to statement timeout') }, 'authors')).message, 'Could not read authors')

// unsure — printed, not counted
const unsure = [
  ['one: permission denied (42501) throws rather than 404', () => show(run(() => readOne({ data: null, error: err('42501') }, 'book')))],
  ['list: null data with no error reads as empty', () => show(run(() => readList({ data: null }, 'books')))],
]
for (const [name, fn] of unsure) console.log(`unsure ${name}: ${fn()}`)

if (fails) { console.log(`\n${fails} failed`); process.exit(1) }
console.log('\nall cases pass')
