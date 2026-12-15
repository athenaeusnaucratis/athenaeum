// Cases for intField / yearField (lib/fields.mjs), written before them (audit 2026-12-15 code W8).
// parseInt without a NaN check turned "c. 1890" into a cleared year and "1,250" into 1.
// Each returns { value } (undefined = field not sent, null = cleared) or { bad: true }.
// Run: node lib/fields.test.mjs
import { intField, yearField, readNumberFields } from './fields.mjs'

let bad = 0, n = 0
const eq = (group, name, got, want) => {
  n++
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) bad++
  console.log(`${ok ? 'ok  ' : 'FAIL'} [${group}] ${name} -> ${JSON.stringify(got)}${ok ? '' : ` (want ${JSON.stringify(want)})`}`)
}

// ── must pass: intField
eq('pass', 'int: number', intField(256), { value: 256 })
eq('pass', 'int: digit string', intField('256'), { value: 256 })
eq('pass', 'int: spaces trimmed', intField(' 256 '), { value: 256 })
eq('pass', 'int: thousands comma', intField('1,250'), { value: 1250 })
eq('pass', 'int: not sent stays not sent', intField(undefined), { value: undefined })
eq('pass', 'int: empty clears', intField(''), { value: null })
eq('pass', 'int: null clears', intField(null), { value: null })
// ── must pass: yearField
eq('pass', 'year: number', yearField(1890), { value: 1890 })
eq('pass', 'year: string', yearField('1890'), { value: 1890 })
eq('pass', 'year: circa', yearField('c. 1890'), { value: 1890 })
eq('pass', 'year: brackets', yearField('[1890]'), { value: 1890 })
eq('pass', 'year: date string', yearField('2004-05-01'), { value: 2004 })
eq('pass', 'year: not sent', yearField(undefined), { value: undefined })
eq('pass', 'year: empty clears', yearField(''), { value: null })

// ── must fail: garbage is refused, not stored as blank or as a wrong number
eq('fail', 'int: roman + arabic page count', intField('xii, 256'), { bad: true })
eq('fail', 'int: words', intField('about 300'), { bad: true })
eq('fail', 'int: fraction', intField('12.5'), { bad: true })
eq('fail', 'int: negative', intField('-3'), { bad: true })
eq('fail', 'int: number with letters after', intField('256pp'), { bad: true })
eq('fail', 'int: NaN', intField(NaN), { bad: true })
eq('fail', 'int: boolean', intField(true), { bad: true })
eq('fail', 'int: misplaced comma "1,25"', intField('1,25'), { bad: true })
eq('fail', 'year: no year in it', yearField('unknown'), { bad: true })
eq('fail', 'year: three digits', yearField('890'), { bad: true })
eq('fail', 'year: out of range', yearField(2500), { bad: true })
eq('fail', 'year: decade', yearField('1890s'), { bad: true })

// readNumberFields (cases written after the helper, before any route uses it)
eq('pass', 'fields: only sent fields come back', readNumberFields({ page_count: '256', title: 'x' }, { publication_year: 'year', page_count: 'int' }), { values: { page_count: 256 } })
eq('pass', 'fields: cleared field comes back null', readNumberFields({ publication_year: '' }, { publication_year: 'year' }), { values: { publication_year: null } })
eq('fail', 'fields: a bad year names the field', readNumberFields({ publication_year: 'soon' }, { publication_year: 'year' }), { error: 'publication year must be a year' })
eq('fail', 'fields: a bad count names the field', readNumberFields({ page_count: 'xii, 256' }, { page_count: 'int' }), { error: 'page count must be a whole number' })

// ── unsure: printed, no verdict
for (const v of ['1890-1895', 'c1890', 0, '0']) console.log('unsure year', JSON.stringify(v), '->', JSON.stringify(yearField(v)))
for (const v of [0, '0', '007']) console.log('unsure int', JSON.stringify(v), '->', JSON.stringify(intField(v)))

console.log(`\n${n - bad}/${n} passed`)
process.exit(bad ? 1 : 0)
