// Decide from an eBay listing title alone whether it is a copy of a dated book without an ISBN:
// the book's title words appear together, and the book's year appears as a year.
// Fixture: lib/ebay-listing.test.mjs
import { fold, words, dropArticle, REPRINT_WORD, REPRINT_HOUSE, yearsIn } from './antiquarian-listing.mjs'

// A word right after the title that turns it into another book ("The Escoffier Cook Book Companion").
// A short hand-made list, not a general rule: a title can still run into an unlisted word.
const CONTINUES = new Set(['companion', 'supplement', 'guide', 'index', 'sequel', 'workbook', 'journal', 'cookbook', 'cookbooks'])
const LOT = /\b(lot|lots|bundle|set of)\b/

/**
 * @param {string} title  eBay listing title
 * @param {{title:string, year:number}} book
 * @returns {{keep:boolean, reason:string}}
 */
export function judgeEbayTitle(title, book) {
  const have = words(title)
  if (!have.length) return { keep: false, reason: 'no title' }
  const want = dropArticle(words(book.title))
  if (!want.length) return { keep: false, reason: 'book has no title' }

  let at = -1
  for (let i = 0; i + want.length <= have.length && at < 0; i++) {
    if (want.every((w, j) => have[i + j] === w)) at = i
  }
  if (at < 0) return { keep: false, reason: 'title differs' }
  if (CONTINUES.has(have[at + want.length])) return { keep: false, reason: 'title continues into a different work' }

  const t = fold(title)
  if (LOT.test(t)) return { keep: false, reason: 'lot of several books' }
  if (REPRINT_WORD.test(t) || REPRINT_HOUSE.test(t)) return { keep: false, reason: 'reprint' }
  if (!yearsIn(title).includes(book.year)) return { keep: false, reason: 'year not stated' }
  return { keep: true, reason: 'same title and year' }
}
