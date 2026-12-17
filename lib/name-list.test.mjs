// Cases for lib/name-list.mjs: translators stored as a list of names.
// Written before name-list.mjs.
// Run: node lib/name-list.test.mjs
//
// toNameList: what the database stores. A list stays as given (each entry one
// name, a comma inside it kept); typed text is split on ";" only.
// namesFromPrinted: a credit line as printed or as the scan model writes it,
// where a comma may separate people. It splits only when every piece looks
// like a full name (two or more words, the last with two or more letters);
// otherwise the text stays one entry for the owner to fix.
import { toNameList, namesFromPrinted } from './name-list.mjs'

let failed = 0
const show = v => JSON.stringify(v)
function eq(name, got, want) {
  if (show(got) !== show(want)) { failed++; console.log(`FAIL ${name}\n  got  ${show(got)}\n  want ${show(want)}`) }
}
function unsure(name, got) { console.log(`unsure  ${name} -> ${show(got)}`) }

// ── must pass: toNameList ──
eq('list kept in order', toNameList(['Philip Hyman', 'Mary Hyman']), ['Philip Hyman', 'Mary Hyman'])
eq('a comma inside a listed name is kept', toNameList(['John Smith, Jr.', 'Mary Jones']), ['John Smith, Jr.', 'Mary Jones'])
eq('catalogue form in a list is one name', toNameList(['Rios, Alicia']), ['Rios, Alicia'])
eq('typed text splits on ;', toNameList('Philip Hyman; Mary Hyman'), ['Philip Hyman', 'Mary Hyman'])
eq('typed text with a comma is one name', toNameList('Smith, Jr.'), ['Smith, Jr.'])
eq('spaces tidied', toNameList(['  Anne   McDowall ', '']), ['Anne McDowall'])
eq('repeat dropped, first kept', toNameList(['Mary Hyman', 'mary hyman']), ['Mary Hyman'])
eq('null is no names', toNameList(null), [])
eq('empty text is no names', toNameList(''), [])

// ── must pass: namesFromPrinted ──
eq('two full names', namesFromPrinted('Philip Hyman, Mary Hyman'), ['Philip Hyman', 'Mary Hyman'])
eq('five names, one with an initial', namesFromPrinted('Clarissa Botsford, Arthur Goldhammer, Charles Lambert, Frances M. Lopez-Morillas, Sylvia Stevens'),
  ['Clarissa Botsford', 'Arthur Goldhammer', 'Charles Lambert', 'Frances M. Lopez-Morillas', 'Sylvia Stevens'])
eq('one name with initial', namesFromPrinted('S. Douglas Olson'), ['S. Douglas Olson'])
eq('"and" between full names', namesFromPrinted('Faith Willinger and Jennifer Schwartz'), ['Faith Willinger', 'Jennifer Schwartz'])
eq('", and" before the last', namesFromPrinted('Ann Lee, Bo Chan, and Cy Diaz'), ['Ann Lee', 'Bo Chan', 'Cy Diaz'])
eq('; always separates', namesFromPrinted('Smith, Jr.; Mary Jones'), ['Smith, Jr.', 'Mary Jones'])
eq('a list from the model', namesFromPrinted(['Philip Hyman', 'Mary Hyman']), ['Philip Hyman', 'Mary Hyman'])
eq('one-word company name', namesFromPrinted('Translate-A-Book'), ['Translate-A-Book'])

// ── must fail (must not split) ──
eq('near miss: Jr. is not a person', namesFromPrinted('John Smith, Jr.'), ['John Smith, Jr.'])
eq('near miss: catalogue form', namesFromPrinted('Rios, Alicia'), ['Rios, Alicia'])
eq('near miss: Ph.D. is not a person', namesFromPrinted('Anne Willan, Ph.D.'), ['Anne Willan, Ph.D.'])
eq('near miss: company with S. L. and a city', namesFromPrinted('Natàlia Solé para Equipo de Edición, S. L., Barcelona'),
  ['Natàlia Solé para Equipo de Edición, S. L., Barcelona'])
eq('near miss: shared surname', namesFromPrinted('Philip and Mary Hyman'), ['Philip and Mary Hyman'])
eq('near miss: Simon & Schuster', namesFromPrinted('Simon & Schuster'), ['Simon & Schuster'])
eq('near miss: Spanish "y" is not split', namesFromPrinted('José Ortega y Gasset'), ['José Ortega y Gasset'])
eq('near miss: "and" inside a word', namesFromPrinted('Alexander Sandoval'), ['Alexander Sandoval'])
eq('nothing printed', namesFromPrinted(null), [])
eq('blank printed', namesFromPrinted('  '), [])

// ── unsure ──
unsure('catalogue form with a two-word surname (splits wrongly?)', namesFromPrinted('Van Damme, Jean Claude'))
unsure('Spanish list with "y" (second entry holds two people)', namesFromPrinted('Lourdes March, Alicia Rios y Juan Pérez'))
unsure('initials only after a comma', namesFromPrinted('J. R. R. Tolkien, C. Tolkien'))
unsure('MD after a name, then another person', namesFromPrinted('John Smith, MD, Jane Doe'))

console.log(failed ? `${failed} failed` : 'all passed')
if (failed) process.exitCode = 1
