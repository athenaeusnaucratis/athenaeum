// Matching search results to a book by title, for metadata refresh.
// Cases: lib/title-match.test.mjs
//
// sameTitle(found, ours): the same work. Case, accents, punctuation, "&"/"and" and a
// leading "The/A/An" are ignored, and one side may carry a subtitle the other leaves
// out ("Jerusalem: A Cookbook" = "Jerusalem"). One title merely containing the other
// is not enough ("Baking with Julia" is not "Baking"), and a volume or part number
// must match exactly ("Italian Cooking Volume 2" is not "Italian Cooking").
//
// fillBlanks(result, record, keyedBy): copy a source's values into fields still blank.
// Even an exact title match can be another edition, so a source found by title alone
// ('title') may not supply edition fields: ISBN, year, pages, publisher, cover. Only
// a source looked up by the book's own ISBN ('isbn') may.

export const EDITION_FIELDS = new Set([
  'isbn_13', 'isbn_10', 'publication_year', 'page_count', 'publisher', 'cover_image_url',
])

export function normTitle(s) {
  return String(s ?? '')
    .normalize('NFD').replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’‘`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/^(the|a|an)(\s+|$)/, '')
    .trim()
}

// The part before a subtitle separator (":", " - ", en or em dash).
function mainTitle(s) {
  return String(s ?? '').split(/\s*[:–—]\s*|\s+-\s+/)[0]
}

const VOLUME = /\b(vol|volume|part|book|tome|band|no|number)\s*([0-9]+|[ivxlc]+)\b/

export function sameTitle(found, ours) {
  const a = normTitle(found)
  const b = normTitle(ours)
  if (!a || !b) return false
  if (a === b) return true
  // Past here the titles differ; a volume number anywhere means a different book.
  if (VOLUME.test(a) || VOLUME.test(b)) return false
  const ma = normTitle(mainTitle(found))
  const mb = normTitle(mainTitle(ours))
  // Same main title, and one side has no subtitle at all.
  return !!ma && ma === mb && (ma === a || mb === b)
}

export function fillBlanks(result, record, keyedBy) {
  const out = { ...result }
  const byIsbn = keyedBy === 'isbn'
  for (const [k, v] of Object.entries(record || {})) {
    if (v == null || v === '' || Number.isNaN(v)) continue
    if (!byIsbn && EDITION_FIELDS.has(k)) continue
    if (out[k] == null) out[k] = v
  }
  return out
}
