// Cases for abePrices(html) (lib/abe-prices.mjs), written before it (audit code W11).
// The ISBN price search took a Set of every price-looking number on the page, so two copies at the
// same price counted as one listing, and no currency was checked. abePrices takes one USD price per listing.
// Live check (2026-12-15): ISBN 9780743246262 has 30 USD listings; the old code counted 15 prices.
// Run: node lib/abe-prices.test.mjs
import { abePrices } from './abe-prices.mjs'

const item = (i, cost, cur = 'USD', title = `Copy ${i}`) =>
  `<div data-test-id="listing-item-${i}"><span data-test-id="listing-title">${title}</span>` +
  `<meta data-csa-c-purchase-currency="${cur}" data-csa-c-cost="${cost}"></div>`
const page = (...items) => `<html><body>${items.join('\n')}</body></html>`

let bad = 0, n = 0
const eq = (group, name, got, want) => {
  n++
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) bad++
  console.log(`${ok ? 'ok  ' : 'FAIL'} [${group}] ${name} -> ${JSON.stringify(got)}${ok ? '' : ` (want ${JSON.stringify(want)})`}`)
}

// ── must pass
eq('pass', 'two copies at the same price count twice', abePrices(page(item(1, '25.00'), item(2, '25.00'))), [25, 25])
eq('pass', 'sorted low to high', abePrices(page(item(1, '30'), item(2, '12.5'), item(3, '18'))), [12.5, 18, 30])
eq('pass', 'one listing', abePrices(page(item(1, '9.99'))), [9.99])
eq('pass', 'attribute order reversed', abePrices(page('<div data-test-id="listing-item-1"><span data-test-id="listing-title">X</span><meta data-csa-c-cost="14" data-csa-c-purchase-currency="USD"></div>')), [14])

// ── must fail (left out)
eq('fail', 'a GBP listing is left out', abePrices(page(item(1, '20', 'GBP'), item(2, '22'))), [22])
eq('fail', 'a EUR listing is left out', abePrices(page(item(1, '20', 'EUR'))), [])
eq('fail', 'price 0 left out', abePrices(page(item(1, '0'), item(2, '5'))), [5])
eq('fail', 'price of 10000 or more left out', abePrices(page(item(1, '10000'), item(2, '5'))), [5])
eq('fail', 'a listing with no price is left out', abePrices(page('<div data-test-id="listing-item-1"><span data-test-id="listing-title">X</span></div>', item(2, '7'))), [7])
eq('fail', 'a price outside any listing is not counted', abePrices('<span itemprop="price" content="99"></span>' + page(item(1, '7'))), [7])
eq('fail', 'empty page', abePrices(''), [])
eq('fail', 'null page', abePrices(null), [])

// ── unsure: a listing with no title is dropped by parseAbeListings, even with a price
console.log('unsure no-title listing ->', JSON.stringify(abePrices('<div data-test-id="listing-item-1"><meta data-csa-c-purchase-currency="USD" data-csa-c-cost="5"></div>')))

console.log(`\n${n - bad}/${n} passed`)
process.exit(bad ? 1 : 0)
