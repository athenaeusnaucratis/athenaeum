let cachedToken = null
let tokenExpiry = 0

async function getAccessToken() {
  if (cachedToken && Date.now() < tokenExpiry) return cachedToken

  const clientId = process.env.EBAY_CLIENT_ID
  const clientSecret = process.env.EBAY_CLIENT_SECRET

  if (!clientId || !clientSecret) return null

  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64')

  const res = await fetch('https://api.ebay.com/identity/v1/oauth2/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Authorization': `Basic ${credentials}`,
    },
    body: 'grant_type=client_credentials&scope=https%3A%2F%2Fapi.ebay.com%2Foauth%2Fapi_scope',
    cache: 'no-store',
  })

  if (!res.ok) return null

  const data = await res.json()
  cachedToken = data.access_token
  // Expire 5 min early to be safe
  tokenExpiry = Date.now() + (data.expires_in - 300) * 1000
  return cachedToken
}

// Current eBay listings (Browse API): asking prices, not completed sales.
export async function searchEbayListings(isbn, title) {
  const token = await getAccessToken()
  if (!token) return null

  // Try ISBN first (exact), then full title (if long enough to be specific)
  const queries = []
  if (isbn) queries.push({ q: isbn, source: 'ebay_isbn' })
  if (title && title.length >= 8) queries.push({ q: title, source: 'ebay_title' })

  for (const { q: query, source } of queries) {
    try {
      const params = new URLSearchParams({
        q: query,
        category_ids: '267', // Books & Magazines, including Antiquarian & Collectible (29223); 261186 alone excluded it
        filter: 'buyingOptions:{FIXED_PRICE|AUCTION},conditions:{USED|VERY_GOOD|GOOD|ACCEPTABLE|NEW}',
        sort: 'newlyListed',
        limit: '10',
      })

      const res = await fetch(
        `https://api.ebay.com/buy/browse/v1/item_summary/search?${params}`,
        {
          headers: { 'Authorization': `Bearer ${token}` },
          cache: 'no-store',
        }
      )

      if (!res.ok) continue

      const data = await res.json()
      const items = data.itemSummaries ?? []

      if (items.length === 0) continue

      // Collect USD prices
      const prices = items
        .map(item => {
          const price = parseFloat(item.price?.value)
          const currency = item.price?.currency
          if (currency === 'USD' && price > 0) return price
          return null
        })
        .filter(Boolean)

      if (prices.length === 0) continue

      // Return median price
      prices.sort((a, b) => a - b)
      const mid = Math.floor(prices.length / 2)
      const median = prices.length % 2 === 0
        ? (prices[mid - 1] + prices[mid]) / 2
        : prices[mid]

      return {
        value: Math.round(median * 100) / 100,
        source,
        listings: prices.length,
        low: prices[0],
        high: prices[prices.length - 1],
      }
    } catch (e) {
      console.error('eBay search failed', e?.message)
    }
  }

  return null
}

/**
 * eBay copies of a book without an ISBN, printed in its own year: searches "title year" across
 * all of Books & Magazines and keeps only listings whose title shows the same work and year.
 * eBay summaries are asking prices of current listings, not sales.
 */
export async function searchEbaySameYear(title, year, signed = false) {
  const token = await getAccessToken()
  if (!token || !title || !year) return null
  const { judgeEbayTitle } = await import('./ebay-listing.mjs')
  const { judgeSigned } = await import('./signed-listing.mjs')
  try {
    const params = new URLSearchParams({ q: `${title} ${year}${signed ? ' signed' : ''}`, category_ids: '267', limit: '50' })
    const res = await fetch(`https://api.ebay.com/buy/browse/v1/item_summary/search?${params}`, {
      headers: { 'Authorization': `Bearer ${token}` },
      cache: 'no-store',
    })
    if (!res.ok) return null
    const items = (await res.json()).itemSummaries ?? []
    const prices = items
      .filter(it => it.price?.currency === 'USD' && parseFloat(it.price.value) > 0)
      .filter(it => judgeEbayTitle(it.title, { title, year }).keep && judgeSigned(it.title, signed).keep)
      .map(it => parseFloat(it.price.value))
      .sort((a, b) => a - b)
    if (!prices.length) return null
    const m = Math.floor(prices.length / 2)
    const median = prices.length % 2 ? prices[m] : (prices[m - 1] + prices[m]) / 2
    return {
      value: Math.round(median * 100) / 100,
      source: 'ebay_same_year',
      listings: prices.length,
      low: prices[0],
      high: prices[prices.length - 1],
      prices,
      note: `${prices.length} of ${items.length} eBay listings match title and ${year}${signed ? ', signed copies only' : ''}. Asking prices, not sales.`,
    }
  } catch {
    return null
  }
}
