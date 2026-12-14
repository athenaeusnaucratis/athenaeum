// Cases for lib/price-info.mjs: the mapping both price routes used to build inline.
// Run: node lib/price-info.test.mjs
import { bookPriceInfo } from './price-info.mjs'

let failed = 0
const show = v => JSON.stringify(v)
function eq(name, got, want) {
  if (show(got) !== show(want)) { failed++; console.log(`FAIL ${name}\n  got  ${show(got)}\n  want ${show(want)}`) }
}

const full = {
  isbn_13: '9780141187761', isbn_10: '0141187769', title: 'The Gastronomical Me', subtitle: null,
  language: 'English', country_of_origin: 'US', publication_year: 1943, format: 'hardcover',
  condition: 'good', page_count: 295, edition: '1st', printing_number: '1st', is_signed: true,
  authors: [{ authors: { full_name: 'M. F. K. Fisher' } }, { authors: { full_name: 'Second Author' } }],
  publishers: { name: 'Duell, Sloan and Pearce' },
}

// must pass
eq('ISBN-13 preferred', bookPriceInfo(full).isbn, '9780141187761')
eq('ISBN-10 when there is no ISBN-13', bookPriceInfo({ ...full, isbn_13: null }).isbn, '0141187769')
eq('first author and all authors', [bookPriceInfo(full).info.author, bookPriceInfo(full).info.authors], ['M. F. K. Fisher', ['M. F. K. Fisher', 'Second Author']])
eq('every field the routes passed', bookPriceInfo(full).info, {
  language: 'English', country: 'US', year: 1943, format: 'hardcover', condition: 'good', pages: 295,
  edition: '1st', printing: '1st', subtitle: null, author: 'M. F. K. Fisher', authors: ['M. F. K. Fisher', 'Second Author'],
  publisher: 'Duell, Sloan and Pearce', signed: true,
})
eq('no authors, no publisher', [bookPriceInfo({ ...full, authors: [], publishers: null }).info.author, bookPriceInfo({ ...full, authors: [], publishers: null }).info.authors, bookPriceInfo({ ...full, authors: [], publishers: null }).info.publisher], [undefined, [], undefined])
eq('an author link whose author row is missing is skipped', bookPriceInfo({ ...full, authors: [{ authors: null }, { authors: { full_name: 'B' } }] }).info.authors, ['B'])
// must fail (the wrong value must not come out)
eq('is_signed null is not signed', bookPriceInfo({ ...full, is_signed: null }).info.signed, false)
eq('no ISBN at all gives null, not an empty string', bookPriceInfo({ ...full, isbn_13: '', isbn_10: null }).isbn, null)

if (failed) { console.log(`${failed} failed`); process.exit(1) }
console.log('all passed')
