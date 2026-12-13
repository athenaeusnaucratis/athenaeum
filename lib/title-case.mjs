// Proposes capitals for a stored book title. Cases: lib/title-case.test.mjs.
//
// fixTitleCase(title, language) -> { title, changed, abstain, reason }
// - English titles: lower-case words after the first are raised (Chicago-style
//   small words stay lower); a title wholly in capitals is set in title case.
// - Never lowers a word that is already capitalised or mixed (McGee, iPad, Of).
// - Abstains, proposing nothing, for non-English or unknown-language titles
//   that would change, a one-word title in capitals (brand styling such as
//   NOMA), and a long capitalised word inside a mixed title (CREOLE The ...).

const SMALL = new Set([
  'a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'so', 'yet',
  'as', 'at', 'by', 'in', 'of', 'on', 'to', 'up', 'via', 'vs', 'from', 'into', 'with',
  // particles in names and foreign phrases inside English titles
  // (Ile-de-France, Hotel del Coronado, de' Medici, al-Andalus)
  'de', 'del', 'della', 'di', 'da', 'du', 'des', 'la', 'le', 'les', 'el', 'al', 'van', 'von', 'der',
])
const ROMAN = /^[IVXLCDM]+\.?$/
const hasLetter = s => /\p{L}/u.test(s)
const isUpperWord = s => hasLetter(s) && s === s.toUpperCase() && s !== s.toLowerCase()
const isLowerWord = s => hasLetter(s) && s === s.toLowerCase() && s !== s.toUpperCase()

// Capitalise the first letter, after any leading punctuation.
function cap(word) {
  if (/^\d/.test(word)) return word // 10th, 1st: no capital after a number
  const i = word.search(/\p{L}/u)
  if (i < 0) return word
  return word.slice(0, i) + word[i].toUpperCase() + word.slice(i + 1)
}

// Split into word parts and separators: spaces, "--" and "-" are separators,
// so "farm-to-table" and "America--farm" are handled part by part.
const split = title => title.split(/(\s+|--|-)/)

function titleCase(title) {
  const parts = split(title)
  const wordIdx = parts.map((p, i) => (hasLetter(p) ? i : -1)).filter(i => i >= 0)
  const first = wordIdx[0], last = wordIdx[wordIdx.length - 1]
  let prevSep = ''
  let prevWord = ''
  return parts.map((p, i) => {
    if (!hasLetter(p)) { if (p.trim()) prevSep = p; return p }
    const core = p.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').toLowerCase()
    const afterBreak = prevSep === '--' || /[:!?]$/.test(prevWord)
    prevWord = p; prevSep = ''
    if (!isLowerWord(p)) return p // capitalised or mixed: keep as written
    if (i === first || i === last || afterBreak) return cap(p)
    if (SMALL.has(core)) return p
    return cap(p)
  }).join('')
}

export function fixTitleCase(title, language) {
  const t = title == null ? '' : String(title)
  const keep = { title: t, changed: false, abstain: false, reason: '' }
  if (!hasLetter(t)) return keep
  const english = language === 'English'
  const words = t.split(/\s+/).filter(hasLetter)
  const letters = t.replace(/[^\p{L}]/gu, '')

  // Whole title in capitals
  if (letters === letters.toUpperCase() && letters !== letters.toLowerCase()) {
    if (words.length === 1) return { ...keep, abstain: true, reason: 'one word in capitals (may be the styled name)' }
    if (!english) return { ...keep, abstain: true, reason: `${language || 'unknown-language'} title in capitals` }
    const out = titleCase(t.toLowerCase())
    return { title: out, changed: out !== t, abstain: false, reason: 'English title in capitals' }
  }

  // Capitalised words inside a mixed title: short acronyms and roman numerals stay
  const longCaps = words
    .map(w => w.replace(/^[^\p{L}]+|[^\p{L}.]+$/gu, ''))
    .filter(w => isUpperWord(w) && w.replace(/\./g, '').length > 1 && !ROMAN.test(w) && w.replace(/[^\p{L}]/gu, '').length > 4)
  if (longCaps.length) return { ...keep, abstain: true, reason: `word in capitals: ${longCaps.join(', ')}` }

  const out = titleCase(t)
  if (out === t) return keep
  if (words.length === 1) return { ...keep, abstain: true, reason: 'one word in lower case (may be the styled name)' }
  if (!english) return { ...keep, abstain: true, reason: `${language || 'unknown-language'} title with lower-case words` }
  return { title: out, changed: true, abstain: false, reason: 'English title with lower-case words' }
}
