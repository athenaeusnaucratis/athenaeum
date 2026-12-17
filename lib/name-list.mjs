// Names kept as a list (books.translators is text[]). Cases: lib/name-list.test.mjs
import { splitAuthors, MAX_AUTHORS } from './author-names.mjs'

// What is stored. A list stays as given: each entry is one name, so a comma
// inside it ("John Smith, Jr.") is kept. Typed text is split on ";" only, as the
// author field is. Tidied, repeats dropped, at most MAX_AUTHORS names.
export function toNameList(v) {
  if (Array.isArray(v)) return splitAuthors(v.filter(x => typeof x === 'string').map(x => x.replace(/;/g, ' ')).join(';'))
  if (typeof v === 'string') return splitAuthors(v)
  return []
}

// A piece looks like a full name: two or more words, the last with two or more
// letters (a surname, not "Jr.", "L." or "Ph.D." alone).
function fullName(piece) {
  const words = piece.split(' ').filter(Boolean)
  if (words.length < 2) return false
  const letters = words[words.length - 1].match(/\p{L}/gu) || []
  return letters.length >= 2
}

const SEPARATOR = /\s*,\s*(?:and\s+|&\s*)?|\s+and\s+|\s*&\s*/

// A credit as printed, or as the scan model writes it: ";" always separates;
// "," "and" "&" separate only when every piece is a full name. Otherwise the
// text stays one entry, for the owner to correct.
export function namesFromPrinted(v) {
  if (Array.isArray(v)) return toNameList(v)
  if (typeof v !== 'string') return []
  const out = []
  for (const segment of v.split(';')) {
    const s = segment.normalize('NFC').replace(/\s+/g, ' ').trim()
    if (!s) continue
    const pieces = s.split(SEPARATOR).map(p => p.trim())
    if (pieces.length > 1 && pieces.every(fullName)) out.push(...pieces)
    else out.push(s)
  }
  return toNameList(out)
}

export { MAX_AUTHORS as MAX_NAMES }
