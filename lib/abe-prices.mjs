// USD asking prices from an AbeBooks search results page: one price per listing, sorted.
// Two copies at the same price count twice; listings in other currencies and prices of 0 or
// 10000 and over are left out. Cases: lib/abe-prices.test.mjs
import { parseAbeListings } from './antiquarian-listing.mjs'

export function abePrices(html) {
  return parseAbeListings(html)
    .map(l => l.priceUsd)
    .filter(p => typeof p === 'number' && p > 0 && p < 10000)
    .sort((a, b) => a - b)
}
