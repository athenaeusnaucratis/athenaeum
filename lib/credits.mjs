// A book's full credits list, kept as the copyright page prints it:
// [{ group?, role, name }], in page order. books.credits holds it.
// The book's role fields (Editor, Designer, Photography, ...) are filled from it:
// roleOf() says which field a printed heading belongs to, or null when it
// belongs to none ("Typographer", "Editorial Director", "Additional Photography").
// Those lines stay in the list; nothing on the page is dropped.
// Cases: lib/credits.test.mjs

// Headings that name a different job from the field their words suggest.
const NOT_A_FIELD = /\b(additional|assistant|associate|back cover|author photo\w*|portrait|props?|production|proofread\w*|index\w*|test cooks?|coordinators?|managers?|specialists?|copy[ -]?editors?|food editors?|photo editors?|contributing|concept|revisi[oó]n)\b/

// In order: the first rule whose pattern fits the heading names its field.
const RULES = [
  ['cover_designer', /\b(cover|jacket) design(er|ers|ed)?\b/],
  ['cover_photographer', /\b(cover|jacket) (photos?|photographs?|photography|photographers?)\b/],
  // "Stylist" alone, and home economists, are the food stylist in a cookbook (owner, 2026-12-14).
  ['food_stylist', /\bfood styl(ist|ists|ing)\b|^stylists?$|\bhome economists?\b/],
  ['art_director', /\bart direct(or|ors|ion)\b/],
  // English, then Spanish, French, Italian and German headings. Letters such as
  // "ó" and "ü" are not word characters to \b, so the other languages use
  // letter lookarounds instead.
  ['translators', /\btranslat(or|ors|ion|ed)\b|(?<!\p{L})(traduc(ción|ido|ida|idos|idas|tor|tora|tores|toras|tion|teur|teurs|trice|trices)|traduit(e|es|s)?|tradu(zione|ttore|ttrice|ttori)|tradott[oaie]|übersetz(t|ung|er|erin|erinnen))(?!\p{L})/u],
  ['illustrator', /\b(illustrat(or|ors|ion|ions|ed)|drawings)\b/],
  ['photographer', /\b(photographers?|photography|photographs)\b/],
  ['designer', /\b(designers?|design|designed)\b/],
  ['editor', /\b(editors?|edited)\b/],
  ['text_by', /^(text|texts|words|written)$/],
]

function heading(h) {
  return String(h ?? '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^by /, '')
    .replace(/ by$/, '')
}

export function roleOf(printed) {
  const h = heading(printed)
  if (!h || NOT_A_FIELD.test(h)) return null
  for (const [field, re] of RULES) if (re.test(h)) return field
  return null
}

// The role fields a credits list fills: the first line for each field, in page
// order; every translator line, the lines joined with "; " (a comma inside one
// line may be part of a name; lib/name-list.mjs reads it).
export function rolesFromCredits(credits) {
  const out = {}
  const translators = []
  for (const c of credits ?? []) {
    const field = roleOf(c?.role)
    if (!field || !c.name) continue
    if (field === 'translators') {
      translators.push(c.name)
      out.translators = translators.join('; ')
    } else if (!(field in out)) {
      out[field] = c.name
    }
  }
  return out
}

export const MAX_CREDITS = 150
const clip = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n)

// Check and tidy a credits list before it is stored: { value } or { error }.
export function cleanCredits(list) {
  if (!Array.isArray(list)) return { error: 'Credits must be a list.' }
  if (list.length > MAX_CREDITS) return { error: `Too many credits (${list.length}; at most ${MAX_CREDITS}).` }
  const value = []
  for (const c of list) {
    if (!c || typeof c !== 'object' || Array.isArray(c)) return { error: 'Each credit needs a role and a name.' }
    const group = clip(c.group, 120)
    const role = clip(c.role, 120)
    const name = clip(c.name, 300)
    if (!role || !name) continue
    value.push(group ? { group, role, name } : { role, name })
  }
  return { value }
}
