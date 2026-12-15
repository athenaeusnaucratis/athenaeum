// Cases for setPrimary(client, bookId, classId) (lib/primary-class.mjs), written before it
// (audit 2026-12-15 code W9). The old code cleared the current primary without checking, then
// set a class that might not be linked: the book was left with no primary class and the
// request answered ok. A unique index allows one primary per book, so the clear comes first;
// without a database function the two writes are not one step, and a failed set puts the
// old primary back.
// Run: node lib/primary-class.test.mjs
import { setPrimary } from './primary-class.mjs'

// A fake client: records each call and answers from `answer(call)`.
function fake(answer) {
  const calls = []
  const client = {
    from(table) {
      const call = { table, op: null, vals: null, filters: {}, returning: false }
      const b = {
        select(cols) { if (call.op) call.returning = true; else { call.op = 'select'; call.cols = cols } return b },
        update(vals) { call.op = 'update'; call.vals = vals; return b },
        eq(col, v) { call.filters[col] = v; return b },
        then(res, rej) { calls.push(call); return Promise.resolve(answer(call)).then(res, rej) },
      }
      return b
    },
  }
  return { client, calls }
}
const B = 'book-1'
const rows = (...r) => ({ data: r.map(([class_id, is_primary]) => ({ class_id, is_primary })), error: null })
const ok = data => ({ data, error: null })
const fail = msg => ({ data: null, error: { message: msg } })
const sig = c => `${c.op} ${JSON.stringify(c.vals ?? c.cols)} ${JSON.stringify(c.filters)}`

let bad = 0, n = 0
const check = (group, name, cond, detail) => {
  n++
  if (!cond) bad++
  console.log(`${cond ? 'ok  ' : 'FAIL'} [${group}] ${name}${cond ? '' : ` -- ${detail}`}`)
}

// ── must pass
{
  const { client, calls } = fake(c => c.op === 'select' ? rows(['a', true], ['b', false]) : ok([{ class_id: c.filters.class_id }]))
  const r = await setPrimary(client, B, 'b')
  check('pass', 'switch: no error', !r.error, JSON.stringify(r))
  check('pass', 'switch: read, clear old, set new, in that order', calls.map(sig).join(' | ') ===
    'select "class_id, is_primary" {"book_id":"book-1"} | update {"is_primary":false} {"book_id":"book-1","class_id":"a"} | update {"is_primary":true} {"book_id":"book-1","class_id":"b"}', calls.map(sig).join(' | '))
}
{
  const { client, calls } = fake(c => c.op === 'select' ? rows(['b', false]) : ok([{ class_id: 'b' }]))
  const r = await setPrimary(client, B, 'b')
  check('pass', 'no current primary: no error', !r.error, JSON.stringify(r))
  check('pass', 'no current primary: nothing cleared', calls.length === 2 && calls[1].vals.is_primary === true, calls.map(sig).join(' | '))
}
{
  const { client, calls } = fake(() => rows(['a', false], ['b', true]))
  const r = await setPrimary(client, B, 'b')
  check('pass', 'already primary: no error', !r.error, JSON.stringify(r))
  check('pass', 'already primary: read only', calls.length === 1, calls.map(sig).join(' | '))
}

// ── must fail
{
  const { client, calls } = fake(() => rows(['a', true]))
  const r = await setPrimary(client, B, 'zzz')
  check('fail', 'class not linked: error P0002 (404)', r.error?.code === 'P0002', JSON.stringify(r))
  check('fail', 'class not linked: nothing written', calls.every(c => c.op === 'select'), calls.map(sig).join(' | '))
}
{
  const { client, calls } = fake(() => fail('read broke'))
  const r = await setPrimary(client, B, 'b')
  check('fail', 'read fails: its error is returned', r.error?.message === 'read broke', JSON.stringify(r))
  check('fail', 'read fails: nothing written', calls.length === 1, calls.map(sig).join(' | '))
}
{
  const { client, calls } = fake(c => c.op === 'select' ? rows(['a', true], ['b', false]) : fail('clear broke'))
  const r = await setPrimary(client, B, 'b')
  check('fail', 'clear fails: its error is returned', r.error?.message === 'clear broke', JSON.stringify(r))
  check('fail', 'clear fails: the set is not tried', calls.length === 2, calls.map(sig).join(' | '))
}
{
  const { client, calls } = fake(c => c.op === 'select' ? rows(['a', true], ['b', false])
    : c.vals.is_primary === true && c.filters.class_id === 'b' ? fail('set broke') : ok([{ class_id: c.filters.class_id }]))
  const r = await setPrimary(client, B, 'b')
  check('fail', 'set fails: its error is returned', r.error?.message === 'set broke', JSON.stringify(r))
  check('fail', 'set fails: the old primary is put back', sig(calls.at(-1)) === 'update {"is_primary":true} {"book_id":"book-1","class_id":"a"}', calls.map(sig).join(' | '))
}
{
  const { client, calls } = fake(c => c.op === 'select' ? rows(['a', true], ['b', false])
    : c.vals.is_primary === true && c.filters.class_id === 'b' ? ok([]) : ok([{ class_id: c.filters.class_id }]))
  const r = await setPrimary(client, B, 'b')
  check('fail', 'set changes no row (link removed meanwhile): error P0002', r.error?.code === 'P0002', JSON.stringify(r))
  check('fail', 'set changes no row: the old primary is put back', sig(calls.at(-1)) === 'update {"is_primary":true} {"book_id":"book-1","class_id":"a"}', calls.map(sig).join(' | '))
}
{
  const { client, calls } = fake(c => c.op === 'select' ? rows(['b', false]) : fail('set broke'))
  const r = await setPrimary(client, B, 'b')
  check('fail', 'set fails with no old primary: error, nothing to put back', r.error?.message === 'set broke' && calls.length === 2, calls.map(sig).join(' | '))
}
{
  const { client } = fake(c => c.op === 'select' ? rows(['a', true], ['b', false])
    : c.vals.is_primary === true ? fail(`set ${c.filters.class_id} broke`) : ok([{ class_id: c.filters.class_id }]))
  const r = await setPrimary(client, B, 'b')
  check('fail', 'set and put-back both fail: the set error is returned', r.error?.message === 'set b broke', JSON.stringify(r))
}
{
  const { client, calls } = fake(() => rows())
  const r = await setPrimary(client, B, '')
  check('fail', 'blank class id: error, nothing read or written', r.error && calls.length === 0, JSON.stringify(r) + ' ' + calls.length)
}

// ── unsure (not testable here): two switches at once on the same book can still interleave.
console.log(`\n${n - bad}/${n} passed`)
process.exit(bad ? 1 : 0)
