// Decide whether a bookseller listing is a copy of the same antiquarian book
// (same work, same year, an original printing), and parse AbeBooks result pages.
// Fixture: lib/antiquarian-listing.test.mjs

// Books printed in or before this year are on the antiquarian shelf and priced as antiquarian.
export const ANTIQUARIAN_LAST_YEAR = 1899

const ARTICLES = new Set(['the', 'a', 'an', 'le', 'la', 'les', 'l', 'un', 'une', 'der', 'die', 'das', 'il', 'lo', 'el', 'los', 'las'])

// Lowercase, strip accents, turn everything that is not a letter or digit into single spaces.
export const fold = s => String(s ?? '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/['’]/g, '')
export const words = s => fold(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean)
export const dropArticle = w => (w.length > 1 && ARTICLES.has(w[0]) ? w.slice(1) : w)

// Words a reprint announces itself with, in the title or the publisher line.
export const REPRINT_WORD = /\b(reprint|reprinted|facsimile|fac[- ]?simile|reimpression|reproduction|replica)\b/
// Publishers whose books of old titles are modern reprints, whatever year they print on them.
export const REPRINT_HOUSE = /\b(nabu|kessinger|forgotten books|hansebooks|legare street|wentworth press|creative media partners|bibliolife|bibliobazaar|ulan press|gale ecco|ecco print|hachette livre|bnf|andesite|palala|trieste publishing|scholars? choice|franklin classics|sagwan|leopold classic|literary licensing|createspace|independently published|lightning source|elibron|dodo press|kraus reprint)\b/
// Phrases that mark the copy itself as a reprint when they appear in a description.
const REPRINT_PHRASE = /\b(facsimile (edition|reprint)|reprint edition|this is a reprint|modern reprint|print(ed)? on demand|reproduction of the original|reprinted (by|from)|photo-?reprint)\b/

// Last word of a name, skipping generational suffixes: "Edward H. Vogel Jr." -> "vogel".
const SUFFIX = new Set(['jr', 'sr', 'ii', 'iii', 'iv'])
export const surnameOf = name => words(name).filter(w => !SUFFIX.has(w)).at(-1)

export const yearsIn = s => (fold(s).match(/\b1[4-9]\d\d\b|\b20\d\d\b/g) || []).map(Number)

/**
 * @param {{title:string, author?:string, publisher?:string, description?:string, priceUsd:number|null}} listing
 * @param {{title:string, subtitle?:string, year:number, author?:string}} book
 * @returns {{keep:boolean, reason:string}}
 */
export function judgeListing(listing, book) {
  if (!(listing.priceUsd > 0)) return { keep: false, reason: 'no price' }

  // Title: the listing must open with the book's title (leading article optional), and what
  // follows must be nothing, punctuation, or the start of the book's subtitle.
  const want = dropArticle(words(book.title))
  const have = dropArticle(words(listing.title))
  if (!want.length || want.some((w, i) => have[i] !== w)) return { keep: false, reason: 'title differs' }
  if (have.length > want.length) {
    const sub = words(book.subtitle).slice(0, 2)
    const next = have.slice(want.length, want.length + sub.length)
    const subtitleFollows = sub.length > 0 && sub.every((w, i) => next[i] === w)
    // Is there punctuation right after the matched title words in the original text?
    const pattern = new RegExp('^[^\\p{L}\\p{N}]*(?:' + [...ARTICLES].join('|') + ')?[^\\p{L}\\p{N}]*'
      + want.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^\\p{L}\\p{N}]+'), 'u')
    const m = fold(listing.title).match(pattern)
    const punctuated = m && /^\s*[:,.;(\[\/–—-]/.test(fold(listing.title).slice(m[0].length))
    if (!subtitleFollows && !punctuated) return { keep: false, reason: 'title continues into a different work' }
  }

  // Author: when the listing names one, it must include the surname of one of the book's authors.
  const surnames = (book.authors?.length ? book.authors : [book.author]).map(surnameOf).filter(Boolean)
  if (surnames.length && listing.author) {
    const have = new Set(words(listing.author))
    if (!surnames.some(s => have.has(s))) return { keep: false, reason: 'different author' }
  }

  // Reprints, before the year check: reprint houses often print the original year.
  const titlePub = fold(`${listing.title} ${listing.publisher}`)
  if (REPRINT_WORD.test(titlePub)) return { keep: false, reason: 'reprint/facsimile in title or publisher' }
  if (REPRINT_HOUSE.test(fold(`${titlePub} ${listing.description}`))) return { keep: false, reason: 'reprint publisher' }
  if (REPRINT_PHRASE.test(fold(listing.description))) return { keep: false, reason: 'reprint in description' }

  // Year: the publisher line decides when it has a year; otherwise the year must appear somewhere.
  const pubYears = yearsIn(listing.publisher)
  if (pubYears.length) {
    if (!pubYears.includes(book.year)) return { keep: false, reason: `published ${pubYears.join('/')}` }
  } else if (!yearsIn(`${listing.title} ${listing.description}`).includes(book.year)) {
    return { keep: false, reason: 'year not stated' }
  }

  return { keep: true, reason: 'same title, author and year' }
}

const decode = s => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
const text = s => decode(String(s ?? '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()

/**
 * Parse an AbeBooks search results page into listings.
 * Prices come from the add-to-basket button's data-csa-c-cost, kept only when its currency is USD.
 */
export function parseAbeListings(html) {
  const parts = String(html ?? '').split(/data-test-id="listing-item-\d+"/).slice(1)
  return parts.map(p => {
    const grab = re => { const m = p.match(re); return m ? text(m[1]) : '' }
    const cost = p.match(/data-csa-c-purchase-currency="([A-Z]{3})"[^>]*data-csa-c-cost="([\d.]+)"/)
      || p.match(/data-csa-c-cost="([\d.]+)"[^>]*data-csa-c-purchase-currency="([A-Z]{3})"/)
    let priceUsd = null
    if (cost) {
      const [cur, val] = /^[A-Z]{3}$/.test(cost[1]) ? [cost[1], cost[2]] : [cost[2], cost[1]]
      if (cur === 'USD') priceUsd = parseFloat(val)
    }
    return {
      title: grab(/data-test-id="listing-title"[^>]*>([^<]*)/),
      author: grab(/data-test-id="listing-author-link"[^>]*>([^<]*)/),
      publisher: grab(/data-test-id="publisher-\d+"[^>]*>([^<]*)/),
      // The capture stops inside the next <a ...> tag, so drop that unclosed fragment.
      description: text(((p.match(/data-test-id="description-\d+"[^>]*>([\s\S]*?)data-test-id="contact-seller-link"/) || [])[1] || '')
        .replace(/<[^>]*$/, '')).replace(/\s*Show more\s*$/, ''),
      priceUsd,
    }
  }).filter(l => l.title)
}
