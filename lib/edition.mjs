// Edition and printing are kept on two fixed lists. These read a statement as a
// copyright page, a cover or the owner writes it ("First Edition. Fifth Printing.",
// "10 9 8 7 6 5", "Revised and updated edition") onto those lists, or return
// null when it names nothing on them.
// Cases: lib/edition.test.mjs

const WORDS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth',
  'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth',
  'nineteenth', 'twentieth']
const MAX = WORDS.length

export function ordinal(n) {
  if (!Number.isInteger(n) || n < 1 || n > MAX) return null
  if (n >= 11 && n <= 13) return `${n}th`
  return `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th'}`
}

const NUMBERS = Array.from({ length: MAX }, (_, i) => ordinal(i + 1))
export const EDITIONS = [...NUMBERS, 'Revised', 'Expanded', 'Anniversary', 'Limited', 'Book Club', 'Facsimile']
export const PRINTINGS = [...NUMBERS, 'Reprint']

const WORD_RE = WORDS.join('|')
// "5", "5th", "5th.", "2th" (a wrong suffix still names the number), or "fifth".
const NUM = `(\\d{1,2})(?:st|nd|rd|th)?\\.?`
const numberOf = (digits, word) => (digits ? parseInt(digits, 10) : WORDS.indexOf(word) + 1)

function onList(list, s) {
  return list.find(v => v.toLowerCase() === s) ?? null
}

// A statement that is only a number or an ordinal word: "1", "1st", "First".
function bareOrdinal(s) {
  const m = s.match(new RegExp(`^(?:${NUM}|(${WORD_RE}))$`))
  return m ? ordinal(numberOf(m[1], m[2])) : null
}

export function normalizeEdition(input) {
  const s = String(input ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
  if (!s) return null
  const listed = onList(EDITIONS, s)
  if (listed) return listed

  // Named kinds first: "10th Anniversary Edition" is an anniversary edition, not the 10th.
  if (/\banniversary\b/.test(s)) return 'Anniversary'
  if (/\bfacsimile\b/.test(s)) return 'Facsimile'
  if (/\bbook club\b/.test(s)) return 'Book Club'
  if (/\blimited\b/.test(s)) return 'Limited'
  if (/\brevised\b/.test(s)) return 'Revised'
  if (/\bexpanded\b/.test(s)) return 'Expanded'

  // "1st edition", "Third Edition", "First American Edition" (one word between).
  const m = s.match(new RegExp(`\\b(?:${NUM}|(${WORD_RE}))\\s+(?:[a-z.]+\\s+)?(?:edition|ed\\b\\.?)`))
  if (m) return ordinal(numberOf(m[1], m[2]))

  // A bare number or ordinal word and nothing else ("Second Printing" is not one).
  return bareOrdinal(s)
}

export function normalizePrinting(input) {
  const s = String(input ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
  if (!s) return null
  const listed = onList(PRINTINGS, s)
  if (listed) return listed

  if (/\breprint(?:ed)?\b/.test(s)) return 'Reprint'

  // "Fifth Printing", "2nd printing", "3rd impression".
  const m = s.match(new RegExp(`\\b(?:${NUM}|(${WORD_RE}))\\s+(?:printing|impression)\\b`))
  if (m) return ordinal(numberOf(m[1], m[2]))

  // A number line: three or more small numbers; the printing is the lowest one shown.
  if (/^\d{1,2}(?: \d{1,2}){2,}$/.test(s)) return ordinal(Math.min(...s.split(' ').map(Number)))

  return bareOrdinal(s)
}
