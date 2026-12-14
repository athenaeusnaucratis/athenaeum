// Cases for the ISBN check digits and for the ISBNs a copyright-page scan keeps
// (lib/isbn.mjs: isbn13Ok, isbn10Ok, isbn13From10, scannedIsbns).
// A scan keeps an ISBN-13 only when its check digit is right, and works out the
// ISBN-13 from a valid printed ISBN-10. Real case: The Food of China prints only
// ISBN 1 74045 284 4; a scan saved 9781740452844, which fails its check digit.
// Check digits below were worked out by hand. Run: node lib/isbn-check.test.mjs
import { isbn13Ok, isbn10Ok, isbn13From10, scannedIsbns } from './isbn.mjs'

let failed = 0, passed = 0
const show = v => JSON.stringify(v)
function eq(name, got, want) {
  if (show(got) === show(want)) { passed++; return }
  failed++
  console.log(`FAIL ${name}\n  got  ${show(got)}\n  want ${show(want)}`)
}
function unsure(name, got) { console.log(`unsure  ${name} -> ${show(got)}`) }

// ── must pass ──
eq('13 valid (Penguin Odyssey)', isbn13Ok('9780140449136'), true)
eq('13 valid (Food of China, worked out)', isbn13Ok('9781740452847'), true)
eq('13 valid with a 979 prefix', isbn13Ok('9791032000243'), true)
eq('10 valid (Food of China)', isbn10Ok('1740452844'), true)
eq('10 valid (Heritage of Spanish Cooking)', isbn10Ok('0679416285'), true)
eq('10 valid with a final X', isbn10Ok('080442957X'), true)
eq('13 from 10: Food of China', isbn13From10('1740452844'), '9781740452847')
eq('13 from 10: Heritage of Spanish Cooking', isbn13From10('0679416285'), '9780679416289')
eq('13 from 10: Odyssey', isbn13From10('0140449132'), '9780140449136')
eq('13 from 10: final X', isbn13From10('080442957X'), '9780804429573')
eq('scan: the bad Food of China ISBN-13 is replaced by the worked-out one',
  scannedIsbns({ isbn_13: '9781740452844', isbn_10: '1740452844' }), { isbn_13: '9781740452847', isbn_10: '1740452844' })
eq('scan: only an ISBN-10 printed', scannedIsbns({ isbn_13: null, isbn_10: '0679416285' }), { isbn_13: '9780679416289', isbn_10: '0679416285' })
eq('scan: both printed and valid stay', scannedIsbns({ isbn_13: '9780140449136', isbn_10: '0140449132' }), { isbn_13: '9780140449136', isbn_10: '0140449132' })
eq('scan: hyphens and spaces removed', scannedIsbns({ isbn_13: '978-0-14-044913-6', isbn_10: '0 679 41628 5' }), { isbn_13: '9780140449136', isbn_10: '0679416285' })
eq('scan: lower-case x read as X', scannedIsbns({ isbn_13: null, isbn_10: '080442957x' }), { isbn_13: '9780804429573', isbn_10: '080442957X' })
eq('scan: only an ISBN-13 printed; no ISBN-10 is made up', scannedIsbns({ isbn_13: '9780140449136', isbn_10: null }), { isbn_13: '9780140449136', isbn_10: null })
eq('scan: nothing printed', scannedIsbns({}), { isbn_13: null, isbn_10: null })

// ── must fail: near-misses ──
eq('13 with the ISBN-10 check digit copied (the saved Food of China value)', isbn13Ok('9781740452844'), false)
eq('13 one digit short', isbn13Ok('978174045284'), false)
eq('13 with an X', isbn13Ok('97817404528X7'), false)
eq('13 missing', isbn13Ok(null), false)
eq('10 with a wrong check digit', isbn10Ok('1740452845'), false)
eq('10 with X not at the end', isbn10Ok('X740452844'), false)
eq('10 one digit short', isbn10Ok('174045284'), false)
eq('no ISBN-13 from an ISBN-10 that fails its check', isbn13From10('1740452845'), null)
eq('no ISBN-13 from nothing', isbn13From10(null), null)
eq('scan: a misprinted ISBN-10 is kept as printed, but no ISBN-13 is made from it',
  scannedIsbns({ isbn_13: null, isbn_10: '0679416286' }), { isbn_13: null, isbn_10: '0679416286' })
eq('scan: a bad ISBN-13 with no ISBN-10 is dropped', scannedIsbns({ isbn_13: '9781740452844', isbn_10: null }), { isbn_13: null, isbn_10: null })
eq('scan: too short to be an ISBN', scannedIsbns({ isbn_13: '12345', isbn_10: '06794162' }), { isbn_13: null, isbn_10: null })
eq('scan: a number, not text', scannedIsbns({ isbn_13: 9780140449136, isbn_10: null }), { isbn_13: '9780140449136', isbn_10: null })

// ── unsure ──
unsure('both valid but for different books (not cross-checked)', scannedIsbns({ isbn_13: '9780140449136', isbn_10: '1740452844' }))

console.log(`${passed} passed, ${failed} failed (${passed + failed} with a verdict)`)
if (failed) process.exit(1)
