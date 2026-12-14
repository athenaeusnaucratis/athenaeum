// Cases for lib/edition.mjs: edition and printing statements, as a copyright
// page, a cover or the owner writes them, read onto the fixed lists.
// Run: node lib/edition.test.mjs
import { EDITIONS, PRINTINGS, normalizeEdition, normalizePrinting } from './edition.mjs'

let failed = 0
function eq(name, got, want) {
  if (got !== want) { failed++; console.log(`FAIL ${name}\n  got  ${JSON.stringify(got)}\n  want ${JSON.stringify(want)}`) }
}
function unsure(name, got) { console.log(`unsure  ${name} -> ${JSON.stringify(got)}`) }

// ── the lists ──
eq('editions run 1st to 20th, then the named kinds', EDITIONS.join(','),
  '1st,2nd,3rd,4th,5th,6th,7th,8th,9th,10th,11th,12th,13th,14th,15th,16th,17th,18th,19th,20th,Revised,Expanded,Anniversary,Limited,Book Club,Facsimile')
eq('printings run 1st to 20th, then Reprint', PRINTINGS.join(','),
  '1st,2nd,3rd,4th,5th,6th,7th,8th,9th,10th,11th,12th,13th,14th,15th,16th,17th,18th,19th,20th,Reprint')

// ── edition: must pass ──
eq('First Edition', normalizeEdition('First Edition'), '1st')
eq('First', normalizeEdition('First'), '1st')
eq('1st', normalizeEdition('1st'), '1st')
eq('a bare 1', normalizeEdition('1'), '1st')
eq('1st ed.', normalizeEdition('1st ed.'), '1st')
eq('Third Edition', normalizeEdition('Third Edition'), '3rd')
eq('2nd edition, lower case', normalizeEdition('2nd edition'), '2nd')
eq('Thirteenth Edition', normalizeEdition('Thirteenth Edition'), '13th')
eq('twentieth', normalizeEdition('Twentieth Edition'), '20th')
eq('the page line, edition and printing together', normalizeEdition('First Edition. Fifth Printing.'), '1st')
eq('1st edition 2nd printing', normalizeEdition('1st edition 2nd printing'), '1st')
eq('Revised and updated edition', normalizeEdition('Revised and updated edition'), 'Revised')
eq('Revised', normalizeEdition('Revised'), 'Revised')
eq('Expanded Edition', normalizeEdition('Expanded Edition'), 'Expanded')
eq('Limited Edition', normalizeEdition('Limited Edition'), 'Limited')
eq('Book Club Edition', normalizeEdition('Book Club Edition'), 'Book Club')
eq('Facsimile edition', normalizeEdition('Facsimile edition'), 'Facsimile')
eq('a list value stays as it is', normalizeEdition('Book Club'), 'Book Club')
eq('wrong suffix on a number', normalizeEdition('2th edition'), '2nd')

// ── edition: must fail (null) ──
eq('empty', normalizeEdition(''), null)
eq('null', normalizeEdition(null), null)
eq('near miss: an anniversary number is not the edition number', normalizeEdition('10th Anniversary Edition'), 'Anniversary')
eq('near miss: a printing alone is not an edition', normalizeEdition('Second Printing'), null)
eq('near miss: a number line is not an edition', normalizeEdition('10 9 8 7 6 5 4 3 2 1'), null)
eq('near miss: a year is not an edition', normalizeEdition('2013'), null)
eq('a binding is not an edition', normalizeEdition('Paperback edition'), null)
eq('Special is not on the list', normalizeEdition('Special Edition'), null)
eq('past the list', normalizeEdition('21st edition'), null)
eq('Reprint is a printing, not an edition', normalizeEdition('Reprint'), null)

// ── printing: must pass ──
eq('5th', normalizePrinting('5th'), '5th')
eq('a bare 5', normalizePrinting('5'), '5th')
eq('Fifth Printing', normalizePrinting('Fifth Printing'), '5th')
eq('the page line, edition and printing together', normalizePrinting('First Edition. Fifth Printing.'), '5th')
eq('first printing', normalizePrinting('first printing'), '1st')
eq('number line down to 1', normalizePrinting('10 9 8 7 6 5 4 3 2 1'), '1st')
eq('number line down to 5', normalizePrinting('10 9 8 7 6 5'), '5th')
eq('number line alternating, lowest is 3', normalizePrinting('3 5 7 9 10 8 6 4'), '3rd')
eq('Reprint', normalizePrinting('Reprint'), 'Reprint')
eq('Reprinted 1995', normalizePrinting('Reprinted 1995'), 'Reprint')
eq('Reprinted 1995, 1998', normalizePrinting('Reprinted 1995, 1998'), 'Reprint')
eq('2nd', normalizePrinting('2nd'), '2nd')

// ── printing: must fail (null) ──
eq('empty', normalizePrinting(''), null)
eq('near miss: First Edition says nothing about the printing', normalizePrinting('First Edition'), null)
eq('near miss: Printed in China is not a printing', normalizePrinting('Printed in China'), null)
eq('near miss: a year is not a printing', normalizePrinting('2013'), null)
eq('near miss: a two-year range is not a number line', normalizePrinting('2012 2013'), null)
eq('near miss: two short years are not a number line', normalizePrinting('12 13'), null)
eq('Limited Edition is an edition', normalizePrinting('Limited Edition'), null)
eq('past the list', normalizePrinting('25th printing'), null)

// ── unsure ──
unsure('First American Edition', normalizeEdition('First American Edition'))
unsure('Revised and Expanded Edition', normalizeEdition('Revised and Expanded Edition'))
unsure('Turkish "1. Baskı" as printing', normalizePrinting('1. Baskı'))
unsure('years and printings on one line', normalizePrinting('13 14 15 16 17 10 9 8 7 6 5 4 3 2 1'))
unsure('French "Première édition"', normalizeEdition('Première édition'))

if (failed) { console.log(`${failed} failed`); process.exit(1) }
console.log('all passed')
