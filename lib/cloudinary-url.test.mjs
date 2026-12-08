// Fixture for cldThumb(url, width). Written before the helper.
// Run: node lib/cloudinary-url.test.mjs
import { cldThumb } from './cloudinary-url.mjs'

const C = 'https://res.cloudinary.com/mqhcplej/image/upload/'
const P = 'v1789369859/athenaeum/686772ec-f945-4b71-888b-97dc4e7523d6/0_1789369859492.jpg'
const T = 'w_420,q_auto,f_auto/'

const cases = [
  // ── must pass: Cloudinary image URLs get the transform inserted after /upload/
  ['pass', 'versioned title page', [C + P, 420], C + T + P],
  ['pass', 'width 900', [C + P, 900], C + 'w_900,q_auto,f_auto/' + P],
  ['pass', 'cover.jpg path', [C + 'v1789380780/athenaeum/x/cover.jpg', 420], C + T + 'v1789380780/athenaeum/x/cover.jpg'],
  ['pass', 'no version segment', [C + 'athenaeum/x/0_1.jpg', 420], C + T + 'athenaeum/x/0_1.jpg'],
  ['pass', 'plain http', ['http://res.cloudinary.com/mqhcplej/image/upload/' + P, 420], 'http://res.cloudinary.com/mqhcplej/image/upload/' + T + P],
  ['pass', 'query string kept', [C + P + '?_a=1', 420], C + T + P + '?_a=1'],
  ['pass', 'other cloud name', ['https://res.cloudinary.com/other/image/upload/' + P, 420], 'https://res.cloudinary.com/other/image/upload/' + T + P],
  ['pass', 'only first /image/upload/ replaced', [C + 'v1/a/image/upload/b.jpg', 420], C + T + 'v1/a/image/upload/b.jpg'],

  // ── must fail: returned unchanged
  ['fail', 'null', [null, 420], null],
  ['fail', 'undefined', [undefined, 420], undefined],
  ['fail', 'empty string', ['', 420], ''],
  ['fail', 'Open Library cover', ['https://covers.openlibrary.org/b/id/123-L.jpg', 420], 'https://covers.openlibrary.org/b/id/123-L.jpg'],
  ['fail', 'other host with /image/upload/', ['https://example.com/x/image/upload/a.jpg', 420], 'https://example.com/x/image/upload/a.jpg'],
  ['fail', 'look-alike host', ['https://res.cloudinary.com.evil.com/mqhcplej/image/upload/a.jpg', 420], 'https://res.cloudinary.com.evil.com/mqhcplej/image/upload/a.jpg'],
  ['fail', 'Cloudinary URL only inside a query', ['https://example.com/?u=' + C + P, 420], 'https://example.com/?u=' + C + P],
  ['fail', 'video upload', ['https://res.cloudinary.com/mqhcplej/video/upload/a.mp4', 420], 'https://res.cloudinary.com/mqhcplej/video/upload/a.mp4'],
  ['fail', 'width 0', [C + P, 0], C + P],
  ['fail', 'negative width', [C + P, -5], C + P],
  ['fail', 'width as string', [C + P, '420'], C + P],
  ['fail', 'fractional width', [C + P, 420.5], C + P],
  ['fail', 'not a URL', ['not a url', 420], 'not a url'],

  // ── unsure: behaviour chosen, worth a human look
  ['unsure', 'existing transform is chained, not replaced', [C + 'c_fill,w_200/' + P, 420], C + T + 'c_fill,w_200/' + P],
  ['unsure', 'same transform twice is chained again', [C + T + P, 420], C + T + T + P],
  ['unsure', 'upper-case host is normalised to lower case by URL()', ['https://RES.CLOUDINARY.COM/mqhcplej/image/upload/' + P, 420], C + T + P],
]

let bad = 0
for (const [group, name, args, want] of cases) {
  let got
  try { got = cldThumb(...args) } catch (e) { got = 'THREW ' + e.message }
  const ok = got === want
  if (!ok) bad++
  console.log(`${ok ? 'ok  ' : 'FAIL'} [${group}] ${name}${ok ? '' : `\n     want ${want}\n     got  ${got}`}`)
}
console.log(`\n${cases.length - bad}/${cases.length} cases match`)
process.exit(bad ? 1 : 0)
