// Is a search result about the same person as our author or chef?
// Cases: lib/person-match.test.mjs (written first).
import { normTitle } from './title-match.mjs'

// Lowercase, no accents, no punctuation; runs of initials join ("M. F. K." -> "mfk").
export function normName(s) {
  const words = String(s ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
  const out = []
  let lastWasInitial = false
  for (const w of words) {
    if (w.length === 1 && lastWasInitial) out[out.length - 1] += w
    else out.push(w)
    lastWasInitial = w.length === 1
  }
  return out.join(' ')
}

export function samePerson(found, ours) {
  const a = normName(found)
  const b = normName(ours)
  return !!a && a === b
}

const FOOD = new Set([
  'chef', 'chefs', 'cook', 'cooks', 'cookery', 'cooking', 'cookbook', 'cookbooks',
  'culinary', 'cuisine', 'food', 'foods', 'gastronome', 'gastronomic', 'gastronomy',
  'gastronomist', 'restaurateur', 'restaurateurs', 'restaurant', 'restaurants',
  'baker', 'bakers', 'baking', 'pastry', 'patissier', 'chocolatier', 'confectioner',
  'cheesemonger', 'cheese', 'wine', 'winemaker', 'sommelier', 'recipe', 'recipes',
  'butcher', 'brewer', 'caterer', 'nutritionist', 'dietitian',
])

// First sentence: stop at . ! ? after a lowercase word, so "M. F. K." and "Jr." don't end it.
function firstSentence(s) {
  return String(s ?? '').split(/(?<=[a-z]{2}[.!?])\s+(?=[A-Z])/)[0]
}

export function wikiMatchesPerson(summary, name, bookTitles = []) {
  if (!summary || summary.type !== 'standard' || !summary.extract) return false
  const title = String(summary.title ?? '').replace(/\s*\([^)]*\)\s*$/, '')
  if (!samePerson(title, name)) return false

  // The person's own name is not evidence ("Robin Cook", "Jenny Baker").
  const nameWords = new Set(normName(name).split(' '))
  const desc = String(summary.description ?? '').trim()
  const text = desc || firstSentence(summary.extract)
  if (normName(text).split(' ').some(w => !nameWords.has(w) && FOOD.has(w))) return true

  // Or the summary names one of their books (two words or more, so "Home" doesn't count).
  const body = ` ${normTitle(summary.extract)} `
  return bookTitles.some(t => {
    const main = normTitle(String(t ?? '').split(/\s*[:–—]\s*/)[0])
    return main.split(' ').length >= 2 && body.includes(` ${main} `)
  })
}
