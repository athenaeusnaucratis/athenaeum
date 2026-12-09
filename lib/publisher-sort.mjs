// How a publisher is filed in the A–Z index: as written, with spacing tidied and a leading
// English "The" moved to the end ("The Knapp Press" → "Knapp Press, The").
// Fixture: publisher-sort.test.mjs
export function publisherFiling(name) {
  const n = String(name ?? '').replace(/\s+/g, ' ').trim()
  const m = n.match(/^The (.+)$/)
  return m ? `${m[1]}, The` : n
}
