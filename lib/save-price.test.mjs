// Cases for lib/save-price.mjs. Run: node lib/save-price.test.mjs
import { priceArgs, manualPriceArgs, batchIds, MAX_BATCH } from './save-price.mjs'

let failed = 0
const show = v => JSON.stringify(v)
function eq(name, got, want) {
  const ok = show(got) === show(want)
  if (!ok) { failed++; console.log(`FAIL ${name}\n  got  ${show(got)}\n  want ${show(want)}`) }
}
function isError(name, got) {
  const ok = got && typeof got.error === 'string' && !('args' in got) && !('ids' in got)
  if (!ok) { failed++; console.log(`FAIL ${name} (want an error)\n  got  ${show(got)}`) }
}
function unsure(name, got) { console.log(`unsure  ${name} -> ${show(got)}`) }

const B = '11111111-1111-4111-8111-111111111111'
const ebay = { name: 'ebay', value: 24.5, listings: 7, low: 12, high: 60 }
const abe = { name: 'abebooks', value: 30, listings: 3, low: 20, high: 45, note: 'first edition' }
const lookup = (o = {}) => ({ value: 27.25, median: 27.25, source: 'ebay+abebooks', sources: [ebay, abe], sourceCount: 2, ...o })

// ── must pass ────────────────────────────────────────────────────────
eq('two sources: value, source and both rows',
  priceArgs(B, lookup()),
  { args: { p_book_id: B, p_value: 27.25, p_source: 'ebay+abebooks', p_sources: [
    { name: 'ebay', value: 24.5, listings: 7, low: 12, high: 60, note: null },
    { name: 'abebooks', value: 30, listings: 3, low: 20, high: 45, note: 'first edition' },
  ] } })

eq('median is saved when it differs from value',
  priceArgs(B, lookup({ value: 99, median: 27.25 })).args.p_value, 27.25)

eq('value is used when there is no median',
  priceArgs(B, lookup({ median: undefined, value: 31 })).args.p_value, 31)

eq('AI estimate: one row with its confidence dropped, note kept',
  priceArgs(B, { value: 40, median: 40, source: 'ai_estimate', sources: [{ name: 'ai_estimate', value: 40, listings: 0, low: 25, high: 60, confidence: 'low', note: 'scarce' }] }).args.p_sources,
  [{ name: 'ai_estimate', value: 40, listings: 0, low: 25, high: 60, note: 'scarce' }])

eq('missing optional fields become null',
  priceArgs(B, lookup({ sources: [{ name: 'ebay', value: 10 }] })).args.p_sources,
  [{ name: 'ebay', value: 10, listings: null, low: null, high: null, note: null }])

eq('a repeated source name is kept once, first figure',
  priceArgs(B, lookup({ sources: [ebay, { ...ebay, value: 99 }] })).args.p_sources.map(s => s.value), [24.5])

eq('manual value: number, source manual, sources left alone (null)',
  manualPriceArgs(B, 45), { args: { p_book_id: B, p_value: 45, p_source: 'manual', p_sources: null } })

eq('manual value given as text',
  manualPriceArgs(B, '45.50').args.p_value, 45.5)

eq('manual value with its own source',
  manualPriceArgs(B, 12, 'dealer quote').args.p_source, 'dealer quote')

eq('batch: ids pass through in order',
  batchIds([B, '22222222-2222-4222-8222-222222222222']), { ids: [B, '22222222-2222-4222-8222-222222222222'] })

eq('batch: a repeated id is kept once',
  batchIds([B, B]), { ids: [B] })

eq('batch: exactly the maximum is allowed',
  batchIds(Array.from({ length: MAX_BATCH }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`)).ids?.length, MAX_BATCH)

// ── must fail ────────────────────────────────────────────────────────
isError('no lookup result', priceArgs(B, null))
isError('value zero', priceArgs(B, lookup({ value: 0, median: 0 })))
isError('value negative', priceArgs(B, lookup({ value: -5, median: -5 })))
isError('value not a number', priceArgs(B, lookup({ value: 'abc', median: undefined })))
isError('value too large for the column (numeric 8,2)', priceArgs(B, lookup({ value: 1000000, median: 1000000 })))
isError('no source name', priceArgs(B, lookup({ source: '' })))
isError('no book id', priceArgs('', lookup()))
isError('manual: empty', manualPriceArgs(B, ''))
isError('manual: not a number', manualPriceArgs(B, 'twelve'))
isError('manual: "12abc" is not a number (near-miss of parseFloat)', manualPriceArgs(B, '12abc'))
isError('batch: not a list', batchIds('abc'))
isError('batch: empty list', batchIds([]))
isError('batch: one over the maximum', batchIds(Array.from({ length: MAX_BATCH + 1 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`)))
isError('batch: an id that is not a uuid', batchIds([B, 'not-an-id']))
isError('batch: a number in the list', batchIds([B, 7]))

// ── unsure: printed, no verdict ─────────────────────────────────────
unsure('a source row with no value is dropped, the lookup still saved', priceArgs(B, lookup({ sources: [ebay, { name: 'abebooks', value: null }] })))
unsure('every source row unusable', priceArgs(B, lookup({ sources: [{ name: '', value: 3 }] })))
unsure('listings 2.5 (not a whole number)', priceArgs(B, lookup({ sources: [{ ...ebay, listings: 2.5 }] })).args?.p_sources)
unsure('value with three decimals', priceArgs(B, lookup({ value: 10.005, median: 10.005 })).args?.p_value)

if (failed) { console.log(`${failed} failed`); process.exit(1) }
console.log('all passed')
