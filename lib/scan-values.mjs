// Authors, page count and size read from a copyright page's cataloguing data
// ("The heritage of Spanish cooking / Alicia Rios and Lourdes March. 256 p.
// 33.5 x 24.5 cm."), checked before the scan review shows them.
// Cases: lib/scan-values.test.mjs
import { splitAuthors, joinAuthors } from './author-names.mjs'

// The scan's author list as the form's text: "Alicia Rios; Lourdes March", or null.
export function authorsFromScan(list) {
  const items = Array.isArray(list) ? list : [list]
  const names = items.filter(v => typeof v === 'string')
  const joined = joinAuthors(splitAuthors(names.join(';')))
  return joined || null
}

export const MAX_PAGES = 5000

// "256 p.", "xii, 256 p.", "320 pages", 256 -> 256. Anything else -> null.
export function pagesFromScan(v) {
  let n = null
  if (typeof v === 'number') n = v
  else if (typeof v === 'string') {
    const s = v.replace(/(\d),(?=\d{3}\b)/g, '$1').trim()
    const m = s.match(/(\d+)\s*(p\b|pp\b|pages?\b)/i) || s.match(/^(\d+)$/)
    if (m) n = Number(m[1])
  }
  return Number.isInteger(n) && n >= 1 && n <= MAX_PAGES ? n : null
}

// "33.5 x 24.5 cm", "28 cm", "9 1/4 in": as printed, without a final full stop.
export function dimensionsFromScan(v) {
  if (typeof v !== 'string') return null
  const s = v.replace(/\s+/g, ' ').trim().replace(/\.$/, '')
  if (!s || s.length > 40) return null
  return /\d/.test(s) && /\b(cm|mm|in|inches)\b/i.test(s) ? s : null
}
