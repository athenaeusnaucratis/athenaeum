// Fixture for judgeSigned(text, bookIsSigned). Written before the rule.
// A signed book is priced only from listings that say the copy is signed; an unsigned book
// is priced without them, so one signed copy does not lift an ordinary book's value.
// Run: node lib/signed-listing.test.mjs
import { judgeSigned } from './signed-listing.mjs'

const cases = [
  // ── must keep
  ['keep', 'signed book: real eBay title', true, 'SIGNED Julia Child & More Company 1979 1st Edition Hardcover Cookbook Knopf DJ'],
  ['keep', 'signed book: "signed by the author"', true, 'Julia Child & More Company. Knopf, 1979. Signed by the author on the title page.'],
  ['keep', 'signed book: inscribed', true, 'Inscribed by Julia Child to a friend, first edition 1979'],
  ['keep', 'signed book: autographed', true, 'Julia Child & More Company AUTOGRAPHED 1979'],
  ['keep', 'signed book: "signed and dated"', true, 'First edition, signed and dated by Child'],
  ['keep', 'unsigned book: ordinary listing', false, 'Julia Child & More Company HC 1979 1st Ed Alfred A. Knopf Illus'],
  ['keep', 'unsigned book: "designed" is not "signed"', false, 'Beautifully designed hardcover, 1979, Knopf'],
  ['keep', 'unsigned book: Signet paperback', false, 'The James Beard Cookbook Signet paperback 1970'],
  ['keep', 'unsigned book: says unsigned', false, 'First edition, unsigned, near fine jacket'],
  ['keep', 'unsigned book: says not signed', false, 'Julia Child & More Company 1979, not signed'],
  ['keep', 'unsigned book: facsimile signature', false, 'Julia Child & More Company with facsimile signature on the cover'],

  // ── must reject
  ['reject', 'signed book: ordinary listing', true, 'Julia Child & More Company HC 1979 1st Ed Alfred A. Knopf Illus'],
  ['reject', 'signed book: "designed" is not "signed"', true, 'Beautifully designed hardcover, 1979, Knopf'],
  ['reject', 'signed book: Signet is not signed', true, 'Signet paperback 1970'],
  ['reject', 'signed book: says unsigned', true, 'First edition, unsigned'],
  ['reject', 'signed book: says not signed', true, 'Julia Child & More Company 1979, not signed'],
  ['reject', 'signed book: printed facsimile signature only', true, 'with printed facsimile signature of the author'],
  ['reject', 'signed book: empty text', true, ''],
  ['reject', 'unsigned book: signed listing', false, 'SIGNED Julia Child & More Company 1979 1st Edition'],
  ['reject', 'unsigned book: inscribed listing', false, 'Inscribed by the author, 1979'],
  ['reject', 'unsigned book: autographed listing', false, 'Julia Child & More Company AUTOGRAPHED 1979'],

  // ── unsure: expected value is the rule's choice
  ['unsure:keep', 'unsigned book: inscribed by a previous owner (not the author)', false, 'Gift inscription from previous owner on endpaper, 1979'],
  ['unsure:reject', 'signed book: signed by someone other than the author', true, 'Signed by the illustrator, 1979'],
  ['unsure:keep', 'unsigned book: signed bookplate laid in (bookplate, not the book)', false, 'Signed bookplate laid in, 1979'],
]

let bad = 0
for (const [expect, name, signed, text] of cases) {
  const { keep, reason } = judgeSigned(text, signed)
  const ok = keep === expect.endsWith('keep')
  if (!ok) bad++
  console.log(`${ok ? 'ok  ' : 'FAIL'} [${expect}] ${name} -> ${keep ? 'keep' : 'reject'} (${reason})`)
}
console.log(`\n${cases.length - bad}/${cases.length} as expected`)
process.exit(bad ? 1 : 0)
