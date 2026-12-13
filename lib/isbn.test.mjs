// Cases for cleanIsbn(raw, kind): the ISBN a new book may be saved with.
// kind is 13 or 10, the field the value came from. Returns { value } where
// value is the cleaned ISBN or null (no ISBN given), or { error } with a message.
// The cleaned value is also used inside a PostgREST .or() filter, so anything
// other than digits (and a final X for ISBN-10) must be refused.
// Run: node lib/isbn.test.mjs
import { cleanIsbn } from './isbn.mjs'

const ok = value => ({ value })
const BAD = 'error'

const cases = [
  // must pass
  ['13 plain', '9780140449136', 13, ok('9780140449136')],
  ['13 hyphens', '978-0-14-044913-6', 13, ok('9780140449136')],
  ['13 spaces', '978 0 14 044913 6', 13, ok('9780140449136')],
  ['13 leading space (real row: Eneko Atxa)', ' 9788472121492', 13, ok('9788472121492')],
  ['10 plain', '0140449132', 10, ok('0140449132')],
  ['10 hyphens', '0-14-044913-2', 10, ok('0140449132')],
  ['10 final X', '080442957X', 10, ok('080442957X')],
  ['10 final x lower case', '080442957x', 10, ok('080442957X')],
  ['empty string = no ISBN', '', 13, ok(null)],
  ['blank = no ISBN', '   ', 10, ok(null)],
  ['null = no ISBN', null, 13, ok(null)],
  ['undefined = no ISBN', undefined, 10, ok(null)],

  // must fail
  ['13 too short', '978014044913', 13, BAD],
  ['13 too long', '97801404491366', 13, BAD],
  ['13 with X', '978014044913X', 13, BAD],
  ['13-digit value in the ISBN-10 field (real row: Noma 2.0)', '9781648291722', 10, BAD],
  ['10-digit value in the ISBN-13 field', '0140449132', 13, BAD],
  ['filter injection', '9780140449136,isbn_10.neq.0', 13, BAD],
  ['filter injection with parenthesis', '0140449132)', 10, BAD],
  ['letter O for zero', '978O140449136', 13, BAD],
  ['X not last', 'X140449132', 10, BAD],
  ['10 with 11 characters', '0140449132X', 10, BAD],
  ['words', 'abc', 13, BAD],
  ['object', { a: 1 }, 13, BAD],

  // unsure: decided here, change the test if you decide otherwise
  ['en dashes from a phone keyboard -> stripped', '978–0–14–044913–6', 13, ok('9780140449136')],
  ['"ISBN" prefix -> refused, not guessed', 'ISBN 9780140449136', 13, BAD],
  ['wrong check digit -> accepted (old books carry misprinted ISBNs)', '9780140449137', 13, ok('9780140449137')],
  ['number type 13 -> accepted', 9780140449136, 13, ok('9780140449136')],
  ['number type 10 that lost its leading zero -> refused', 140449132, 10, BAD],
]

let failed = 0
for (const [name, raw, kind, want] of cases) {
  const got = cleanIsbn(raw, kind)
  const pass = want === BAD ? typeof got.error === 'string' && !('value' in got) : got.value === want.value && !got.error
  if (!pass) { failed++; console.log('FAIL', name, 'got', JSON.stringify(got), 'want', JSON.stringify(want)) }
}
console.log(`${cases.length - failed}/${cases.length} passed`)
if (failed) process.exit(1)
