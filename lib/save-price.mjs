// The one path that saves a book's price. Both lookups (app/api/books/[id]/value,
// app/api/books/batch-value) and manual entry go through it. The database function
// save_price (db/migrations/20261213120000_save_price.sql) writes the value, the
// history row and the per-source rows in one transaction.
// Cases: lib/save-price.test.mjs

// The batch route loops over books, and each costs eBay, AbeBooks and possibly
// Claude calls: refuse longer lists.
export const MAX_BATCH = 25

// books.estimated_value_usd is numeric(8,2).
const MAX_VALUE = 999999.99
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const goodValue = v => v !== null && v > 0 && v <= MAX_VALUE

// Strict number from user text: "45.50" yes, "12abc" no (parseFloat would say 12).
function parseAmount(v) {
  if (typeof v === 'number') return num(v)
  if (typeof v !== 'string' || !/^\s*\d+(\.\d+)?\s*$/.test(v)) return null
  return Number(v)
}

function sourceRows(sources) {
  const seen = new Set()
  const rows = []
  for (const s of Array.isArray(sources) ? sources : []) {
    const name = typeof s?.name === 'string' ? s.name.trim() : ''
    const value = num(s?.value)
    if (!name || !goodValue(value) || seen.has(name)) continue
    seen.add(name)
    rows.push({
      name,
      value,
      listings: Number.isInteger(s.listings) ? s.listings : null,
      low: num(s.low),
      high: num(s.high),
      note: typeof s.note === 'string' && s.note ? s.note : null,
    })
  }
  return rows
}

// A lookup result (lib/pricing.js lookupBookPrice) -> the arguments of save_price.
export function priceArgs(bookId, result) {
  if (!bookId) return { error: 'No book id' }
  if (!result) return { error: 'No price data found' }
  const value = num(result.median ?? result.value)
  if (!goodValue(value)) return { error: 'The lookup did not return a usable price' }
  const source = typeof result.source === 'string' ? result.source.trim() : ''
  if (!source) return { error: 'The lookup did not say where the price came from' }
  return { args: { p_book_id: bookId, p_value: value, p_source: source, p_sources: sourceRows(result.sources) } }
}

// A value typed by the owner. The per-source rows are left as they are (null).
export function manualPriceArgs(bookId, value, source) {
  if (!bookId) return { error: 'No book id' }
  const v = parseAmount(value)
  if (!goodValue(v)) return { error: 'Enter a price in dollars, for example 45 or 45.50' }
  const s = typeof source === 'string' && source.trim() ? source.trim() : 'manual'
  return { args: { p_book_id: bookId, p_value: v, p_source: s, p_sources: null } }
}

// The batch route's book_ids: a list of 1 to MAX_BATCH uuids, repeats removed.
export function batchIds(list) {
  if (!Array.isArray(list) || !list.length) return { error: 'No book ids provided' }
  if (!list.every(id => typeof id === 'string' && UUID.test(id))) return { error: 'Every book id must be a uuid' }
  const ids = [...new Set(list)]
  if (ids.length > MAX_BATCH) return { error: `At most ${MAX_BATCH} books per batch (got ${ids.length})` }
  return { ids }
}

// Save through the database function. Returns { error } with a short message;
// the database's own message is logged, not returned.
export async function savePrice(client, prepared) {
  if (prepared.error) return { error: prepared.error, status: 400 }
  const { error } = await client.rpc('save_price', prepared.args)
  if (!error) return {}
  console.error('save_price failed', prepared.args.p_book_id, error.code, error.message)
  if (error.code === 'P0002') return { error: 'Book not found', status: 404 }
  return { error: 'The price could not be saved', status: 500 }
}
