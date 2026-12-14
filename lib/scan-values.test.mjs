// Cases for lib/scan-values.mjs (authors, page count and size read from a
// copyright page) and lib/author-names.mjs (several authors in one text field,
// separated by ";"). Real pages: The Heritage of Spanish Cooking ("The heritage
// of Spanish cooking / Alicia Rios and Lourdes March. 256 p. 33.5 x 24.5 cm.")
// and The Food of China (Hsiung, Deh-Ta; recipes by Deh-Ta Hsiung, Nina Simonds).
// Run: node lib/scan-values.test.mjs
import { authorsFromScan, pagesFromScan, dimensionsFromScan } from './scan-values.mjs'
import { splitAuthors, joinAuthors, MAX_AUTHORS } from './author-names.mjs'

let failed = 0, passed = 0
const show = v => JSON.stringify(v)
function eq(name, got, want) {
  if (show(got) === show(want)) { passed++; return }
  failed++
  console.log(`FAIL ${name}\n  got  ${show(got)}\n  want ${show(want)}`)
}
function unsure(name, got) { console.log(`unsure  ${name} -> ${show(got)}`) }

// ── splitAuthors / joinAuthors: must pass ──
eq('two authors', splitAuthors('Alicia Rios; Lourdes March'), ['Alicia Rios', 'Lourdes March'])
eq('one author', splitAuthors('Deh-Ta Hsiung'), ['Deh-Ta Hsiung'])
eq('spaces and empty parts', splitAuthors('  Alicia  Rios ;; Lourdes March ; '), ['Alicia Rios', 'Lourdes March'])
eq('catalogue form keeps its comma', splitAuthors('Rios, Alicia; March, Lourdes'), ['Rios, Alicia', 'March, Lourdes'])
eq('the same name twice is kept once', splitAuthors('Nina Simonds; nina simonds'), ['Nina Simonds'])
eq('nothing', splitAuthors(''), [])
eq('null', splitAuthors(null), [])
eq('join', joinAuthors(['Alicia Rios', 'Lourdes March']), 'Alicia Rios; Lourdes March')
eq('at most MAX_AUTHORS', splitAuthors(Array.from({ length: 15 }, (_, i) => `Author ${i}`).join('; ')).length, MAX_AUTHORS)
// ── splitAuthors: must fail (near-misses that must stay one name) ──
eq('a comma does not split', splitAuthors('Smith, John'), ['Smith, John'])
eq('"and" does not split', splitAuthors('Ferran Adrià and Albert Adrià'), ['Ferran Adrià and Albert Adrià'])

// ── authorsFromScan: must pass ──
eq('scan list to the form text', authorsFromScan(['Alicia Rios', 'Lourdes March']), 'Alicia Rios; Lourdes March')
eq('scan gives one name as text', authorsFromScan('Deh-Ta Hsiung'), 'Deh-Ta Hsiung')
eq('blanks in the list dropped', authorsFromScan([' ', null, 'Nina Simonds']), 'Nina Simonds')
// ── authorsFromScan: must fail ──
eq('empty list is no author', authorsFromScan([]), null)
eq('entries that are not text are ignored', authorsFromScan([{ name: 'X' }, 7]), null)
eq('nothing', authorsFromScan(null), null)

// ── pagesFromScan: must pass ──
eq('number', pagesFromScan(256), 256)
eq('text number', pagesFromScan('256'), 256)
eq('as the catalogue prints it', pagesFromScan('256 p.'), 256)
eq('roman prelims then pages', pagesFromScan('xii, 256 p.'), 256)
eq('thousands comma', pagesFromScan('1,024 p.'), 1024)
eq('"pages"', pagesFromScan('320 pages'), 320)
// ── pagesFromScan: must fail ──
eq('zero', pagesFromScan(0), null)
eq('negative', pagesFromScan(-5), null)
eq('implausibly many', pagesFromScan(99999), null)
eq('not a whole number', pagesFromScan(256.5), null)
eq('a size is not a page count', pagesFromScan('33.5 x 24.5 cm'), null)
eq('words', pagesFromScan('many'), null)
eq('nothing', pagesFromScan(null), null)

// ── dimensionsFromScan: must pass ──
eq('as printed', dimensionsFromScan('33.5 x 24.5 cm'), '33.5 x 24.5 cm')
eq('height only', dimensionsFromScan(' 28 cm '), '28 cm')
eq('trailing full stop dropped', dimensionsFromScan('24 x 33 cm.'), '24 x 33 cm')
eq('inches', dimensionsFromScan('9 1/4 in'), '9 1/4 in')
// ── dimensionsFromScan: must fail ──
eq('no number', dimensionsFromScan('large'), null)
eq('a number with no unit', dimensionsFromScan('256'), null)
eq('a page count is not a size', dimensionsFromScan('256 p.'), null)
eq('too long to be a size', dimensionsFromScan('33.5 x 24.5 cm '.repeat(10)), null)
eq('nothing', dimensionsFromScan(null), null)

// ── unsure ──
unsure('a year read as pages', pagesFromScan('1992'))
unsure('a name containing ";" splits', splitAuthors('A; B Co.'))

console.log(`${passed} passed, ${failed} failed (${passed + failed} with a verdict)`)
if (failed) process.exit(1)
