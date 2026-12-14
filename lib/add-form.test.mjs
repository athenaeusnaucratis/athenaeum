// Cases for lib/add-form.mjs: the Add Book form takes the fields chosen in a
// copyright-page scan review (app/components/CopyrightPageScanner.js, onApply).
// Written before the module. Run: node lib/add-form.test.mjs
import { EMPTY_FORM, formWithScan } from './add-form.mjs'
import { SCAN_FIELDS } from './copyright-scan.mjs'

let failed = 0, passed = 0
const show = v => JSON.stringify(v)
function eq(name, got, want) {
  if (show(got) === show(want)) { passed++; return }
  failed++
  console.log(`FAIL ${name}\n  got:  ${show(got)}\n  want: ${show(want)}`)
}
const unsureCases = []
const unsure = (name, got) => unsureCases.push(`${name}: ${show(got)}`)

const base = { ...EMPTY_FORM, title: 'Typed Title', publisher: 'KQED' }
const credits = [{ role: 'Typographer', name: 'Ned Takahashi' }, { group: 'Photoshoot Kitchen Team', role: 'Associate Editor', name: "Chris O'Connor" }]

// ── must pass: the form holds every field the scan review offers ──
eq('form has a slot for every scan field', SCAN_FIELDS.filter(k => !(k in EMPTY_FORM)), [])
eq('form starts with an empty credits list', EMPTY_FORM.credits, [])
eq('the original add fields are still there', ['title', 'subtitle', 'author', 'publisher', 'publication_year', 'page_count', 'language', 'cover_image_url', 'isbn_13', 'isbn_10'].filter(k => !(k in EMPTY_FORM)), [])
eq('scan fields start empty', SCAN_FIELDS.filter(k => EMPTY_FORM[k] !== ''), [])

// ── must pass: chosen values land in the form ──
eq('edition', formWithScan(base, { edition: '1st' }).edition, '1st')
eq('printing', formWithScan(base, { printing_number: '5th' }).printing_number, '5th')
eq('year as a number becomes text for the input', formWithScan(base, { publication_year: 1999 }).publication_year, '1999')
eq('a chosen value replaces a typed one (the owner ticked it)', formWithScan(base, { title: "Today's Gourmet" }).title, "Today's Gourmet")
eq('publisher', formWithScan(base, { publisher: 'KQED Books' }).publisher, 'KQED Books')
eq('role field', formWithScan(base, { photographer: 'Nikolay Zürek' }).photographer, 'Nikolay Zürek')
eq('credits list replaces the list', formWithScan(base, { credits }).credits, credits)
eq('untouched fields stay', formWithScan(base, { edition: '1st' }).publisher, 'KQED')
eq('several at once', (({ edition, printing_number, designer }) => [edition, printing_number, designer])(formWithScan(base, { edition: '1st', printing_number: '5th', designer: 'Bernie Schimbke' })), ['1st', '5th', 'Bernie Schimbke'])
eq('no payload leaves the form as it was', formWithScan(base, undefined), base)
eq('empty payload leaves the form as it was', formWithScan(base, {}), base)
{
  const before = show(base)
  formWithScan(base, { title: 'X', credits })
  eq('the form passed in is not changed', show(base), before)
}

// ── must fail: near-misses that must not change the form ──
eq('a key the form has no slot for is dropped', 'location' in formWithScan(base, { location: 'Shelf 3' }), false)
eq('capture_method cannot be set through a scan', 'capture_method' in formWithScan(base, { capture_method: 'csv_import' }), false)
eq('null does not clear a typed value', formWithScan(base, { title: null }).title, 'Typed Title')
eq('an empty string does not clear a typed value', formWithScan(base, { title: '' }).title, 'Typed Title')
eq('spaces only do not clear a typed value', formWithScan(base, { title: '   ' }).title, 'Typed Title')
eq('the "—" placeholder does not clear a typed value', formWithScan(base, { publisher: '—' }).publisher, 'KQED')
eq('a list for a text field is not turned into "A,B"', formWithScan(base, { translators: ['A', 'B'] }).translators, '')
eq('an object for a text field is ignored', formWithScan(base, { editor: { name: 'X' } }).editor, '')
eq('credits that are not a list are ignored', formWithScan({ ...base, credits }, { credits: 'Typographer: Ned' }).credits, credits)

// ── unsure: shown, not judged ──
unsure('year 0 (kept as text; the server reads years with parseYear)', formWithScan(base, { publication_year: 0 }).publication_year)
unsure('an empty credits list replaces a filled one', formWithScan({ ...base, credits }, { credits: [] }).credits)
unsure('true for a text field', formWithScan(base, { editor: true }).editor)

console.log(`${passed} passed, ${failed} failed (${passed + failed} with a verdict); ${unsureCases.length} unsure:`)
for (const u of unsureCases) console.log('  ? ' + u)
if (failed) process.exit(1)
