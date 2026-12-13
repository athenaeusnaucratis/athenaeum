// Cases for metaDescription(text, max) and canonical(path). Written before lib/seo.mjs.
// metaDescription: plain text for <meta name="description">: emphasis stars
// removed, whitespace collapsed, cut at a word boundary within max characters.
// Run: node lib/seo.test.mjs
import { metaDescription, canonical, jsonLd, SITE } from './seo.mjs'

const long = 'Word '.repeat(60).trim() // 299 chars
const cases = [
  // must pass
  ['short', ['A short line.', 160], 'A short line.'],
  ['stars removed', ['The *Deipnosophistae* is old.', 160], 'The Deipnosophistae is old.'],
  ['newlines collapsed', ['Line one.\n\nLine two.', 160], 'Line one. Line two.'],
  ['tabs and runs of spaces', ['a \t  b', 160], 'a b'],
  ['trimmed', ['   padded   ', 160], 'padded'],
  ['cut at word boundary with ellipsis', [long, 30], 'Word Word Word Word Word Word…'],
  ['exactly max kept whole', ['abcde fghij', 11], 'abcde fghij'],
  ['one over max cut', ['abcde fghijk', 11], 'abcde…'],
  ['trailing punctuation before cut dropped', ['Alpha beta, gamma delta', 13], 'Alpha beta…'],
  ['default max is 160 (32 words + ellipsis = 160)', [long], Array(32).fill('Word').join(' ') + '…'],

  // must fail (to produce something wrong): these must come out empty or unchanged
  ['null gives empty', [null, 160], ''],
  ['undefined gives empty', [undefined, 160], ''],
  ['only whitespace gives empty', [' \n ', 160], ''],
  ['bullet star kept', ['* item', 160], '* item'],
  ['multiplication kept', ['5 * 3', 160], '5 * 3'],

  // unsure
  ['a single word longer than max is hard-cut', ['Supercalifragilistic', 10], 'Supercali…'],
  ['ellipsis counts toward max', ['aaaa bbbb cccc', 10], 'aaaa bbbb…'],
]

let failed = 0
for (const [name, args, want] of cases) {
  const got = metaDescription(...args)
  const max = args[1] ?? 160
  if (got !== want) { failed++; console.log('FAIL', name, '\n  got ', JSON.stringify(got), '\n  want', JSON.stringify(want)) }
  else if (got.length > max) { failed++; console.log('FAIL', name, 'longer than max', got.length) }
}

const canon = [
  ['/', `${SITE}/`],
  ['/books/abc', `${SITE}/books/abc`],
  ['books/abc', `${SITE}/books/abc`],
  ['/language/French Canadian', `${SITE}/language/French%20Canadian`],
  ['/language/Fran%C3%A7ais', `${SITE}/language/Fran%C3%A7ais`], // already encoded: not encoded twice
]
for (const [path, want] of canon) {
  const got = canonical(path)
  if (got !== want) { failed++; console.log('FAIL canonical', path, 'got', got, 'want', want) }
}
if (SITE !== 'https://athenaeum-deipnon.com') { failed++; console.log('FAIL SITE', SITE) }

// jsonLd(obj): JSON for a <script type="application/ld+json"> body. Text from
// the catalog must not be able to close the script tag.
const ld = [
  // must pass: round-trips through JSON.parse unchanged
  ['plain', { name: 'Noma 2.0' }],
  ['accents', { name: "Il cucchiaio d'argento — été" }],
  // must fail (to break out): these must not contain "</" or "<!--" raw
  ['closing tag', { name: 'x</script><script>alert(1)</script>' }],
  ['comment open', { name: '<!-- hi' }],
  ['line separators', { name: 'a\u2028b\u2029c' }],
]
for (const [name, obj] of ld) {
  const s = jsonLd(obj)
  let back
  try { back = JSON.parse(s) } catch { back = null }
  if (JSON.stringify(back) !== JSON.stringify(obj)) { failed++; console.log('FAIL jsonLd round-trip', name, s) }
  if (/<\/|<!--|\u2028|\u2029/.test(s)) { failed++; console.log('FAIL jsonLd unescaped', name, s) }
}

const total = cases.length + canon.length + 1 + ld.length
console.log(`${total - failed}/${total} passed`)
if (failed) process.exit(1)
