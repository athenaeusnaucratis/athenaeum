// Cases for lib/search-fold.mjs: the collection search box ignores case and
// accents ("pepin" finds "Pépin"). Written before search-fold.mjs.
// Run: node lib/search-fold.test.mjs
import { fold, foldIncludes } from './search-fold.mjs'

let failed = 0
const show = v => JSON.stringify(v)
function eq(name, got, want) {
  if (show(got) !== show(want)) { failed++; console.log(`FAIL ${name}\n  got  ${show(got)}\n  want ${show(want)}`) }
}
function unsure(name, got) { console.log(`unsure  ${name} -> ${show(got)}`) }
const finds = (text, q) => foldIncludes(text, q)

// ── must pass ──
eq('plain query finds accented name', finds('Jacques Pépin', 'pepin'), true)
eq('accented query finds plain text', finds('Jacques Pepin', 'Pépin'), true)
eq('case ignored', finds('Paella', 'PAELLA'), true)
eq('French: crème brûlée', finds('Crème Brûlée', 'creme brulee'), true)
eq('French ligature œ', finds('Les Œufs', 'oeufs'), true)
eq('Turkish dotless ı', finds('Kadın Budu', 'kadin'), true)
eq('Turkish dotted İ', finds('İstanbul Mutfağı', 'istanbul mutfagi'), true)
eq('Turkish ç, ö, ü, ş', finds('Ölçü ve Şüphe', 'olcu ve suphe'), true)
eq('German ß', finds('Straße', 'strasse'), true)
eq('Danish ø', finds('Smørrebrød', 'smorrebrod'), true)
eq('Spanish ñ', finds('Mañana', 'manana'), true)
eq('cedilla at the start', finds('Ça va', 'ca va'), true)
eq('ISBN digits', finds('9780140449136', '978014'), true)
eq('Polish ł', finds('Kuchnia Łódzka', 'lodzka'), true)
eq('fold itself', fold('Crème Œufs İstanbul'), 'creme oeufs istanbul')

// ── must fail ──
eq('near miss: longer word', finds('Jacques Pépin', 'pepino'), false)
eq('near miss: plural', finds('Crème', 'cremes'), false)
eq('near miss: Turkish suffix', finds('Kadın', 'kadinlar'), false)
eq('near miss: different word sharing a start', finds('Pepita', 'pepin'), false)
eq('letters out of order', finds('Paella', 'pealla'), false)
eq('no text', finds(null, 'pepin'), false)
eq('undefined text', finds(undefined, 'a'), false)
eq('words in another order', finds('brulee creme', 'creme brulee'), false)

// ── unsure ──
unsure('empty query', finds('Paella', ''))
unsure('ligature ﬁ (U+FB01)', finds('ﬁsh', 'fish'))
unsure('Æ', finds('Æbleskiver', 'aebleskiver'))
unsure('apostrophe kinds', finds("Cook’s Illustrated", "cook's"))

console.log(failed ? `${failed} failed` : 'all passed')
if (failed) process.exitCode = 1
