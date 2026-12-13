// The name an author is filed under in the A–Z index: "Escoffier, Auguste".
// A stored sort_name is always used as written.
// Fixture: lib/author-sort.test.mjs

// Words that mark a body (publisher, kitchen, council) rather than a person: never inverted.
const BODY = /\b(books?|press|publish\w*|publications?|kitchens?|magazines?|institute|council|conseil|society|soci[eé]t[eé]|association|federation|club|editors?|staff|company|inc|ltd|foundation|school|academy|acad[eé]mie|culinaires?|restaurants?|hotels?|museum|university|college|league|committee|group|collective|anonymous)\b/i
const LOW_PARTICLE = new Set(['de', 'du', 'des', 'da', 'di', 'del', 'della', 'van', 'von', 'der', 'den', 'ter', 'y'])
const CAP_PARTICLE = new Set(['La', 'Le', 'Les', 'Lo', 'Del', 'Della', 'De', 'Di', 'Da', 'Du', 'Van', 'Von', 'St.', 'Saint'])
const SUFFIX = /^(jr\.?|sr\.?|ii|iii|iv)$/i
// Professional letters after a name are dropped from the filing name.
// Not MA: Ma is a surname (Nancy Chih Ma).
const CREDENTIAL = /^(ms|mba|rd|rdn|ld|cdn|ccn|phd|ph\.d\.|md|rn|mph|dtr)\.?,?$/i
// Classical Arabic names (Ibn Razin al-Tujībī) are filed as written.
const PATRONYMIC = /(^|\s)(ibn|bin|bint|abu)\s/i

function invertPerson(name) {
  const t = name.split(/\s+/)
  while (t.length > 2 && CREDENTIAL.test(t.at(-1))) t.pop()
  let suffix = ''
  if (t.length > 2 && SUFFIX.test(t.at(-1))) suffix = t.pop()
  if (t.length < 2) return [name, suffix].filter(Boolean).join(' ')
  let given, particles, surname
  const p = t.findIndex((w, i) => i > 0 && LOW_PARTICLE.has(w))
  if (p > 0 && p < t.length - 1) {
    let q = p
    while (q < t.length - 1 && LOW_PARTICLE.has(t[q])) q++
    given = t.slice(0, p); particles = t.slice(p, q); surname = t.slice(q)
  } else {
    let j = t.length - 1
    while (j - 1 >= 1 && CAP_PARTICLE.has(t[j - 1])) j--
    given = t.slice(0, j); particles = []; surname = t.slice(j)
  }
  return `${surname.join(' ')}, ${[...given, ...particles, suffix].filter(Boolean).join(' ')}`
}

// A stored sort name is used as written; with none stored, the rule works one
// out from the display name.
export function filingName(fullName, sortName) {
  const sort = String(sortName ?? '').trim()
  if (sort) return sort
  return fileAs(fullName)
}

// The sort name a new author or chef is saved with: "Surname, Given" for a
// person, the name as written for a body. The rule cannot recognise every
// organisation ("Cooking Light"); those are corrected in the editor.
export function fileAs(fullName) {
  let name = String(fullName ?? '').replace(/\s+/g, ' ').trim()
  if (!name) return ''
  let article = ''
  const m = name.match(/^(the)\s+(.+)$/i)
  if (m) { article = m[1]; name = m[2] }
  const withArticle = s => (article ? `${s}, ${article}` : s)
  if (BODY.test(name) || PATRONYMIC.test(name) || /\s(of|von der)\s/i.test(name) || !/\s/.test(name)) return withArticle(name)
  // Several authors: file under the first, keep the rest as written. A single first name
  // ("Massimiliano e Raffaele Alajmo") shares the surname at the end, so it is not split.
  const split = name.match(/^(.+?)(\s+(?:and|&|et|e|y|und)\s+.+)$/i)
  if (split && /\s/.test(split[1].trim())) return withArticle(invertPerson(split[1]) + split[2])
  return withArticle(invertPerson(name))
}

/** Index letter for a filing name: A–Z, or '#' for anything else. */
export function filingLetter(filing) {
  const c = String(filing).normalize('NFD').replace(/[̀-ͯ]/g, '').charAt(0).toUpperCase()
  return /[A-Z]/.test(c) ? c : '#'
}
