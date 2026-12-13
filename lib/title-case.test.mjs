// Cases for fixTitleCase(title, language), written before the rule.
// The rule proposes capitals for a stored title. It only raises lower-case
// words in English titles and lowers whole-title capitals in English titles;
// it never lowers a word that is already capitalised, and it abstains
// (proposes nothing) where a person has to decide.
// Run: node lib/title-case.test.mjs
import { fixTitleCase } from './title-case.mjs'

// must pass: the rule proposes exactly this title
const mustChange = [
  ['Joy of cooking', 'English', 'Joy of Cooking'],
  ['Consider the fork', 'English', 'Consider the Fork'],
  ['Isa does it', 'English', 'Isa Does It'],
  ['Eat like a man', 'English', 'Eat Like a Man'],
  ['Everybody’s wokking', 'English', 'Everybody’s Wokking'],
  ["A southern gentleman's kitchen", 'English', "A Southern Gentleman's Kitchen"], // not Gentleman'S
  ['Bravo! recipes, legends & lore', 'English', 'Bravo! Recipes, Legends & Lore'],
  ['America--farm to table', 'English', 'America--Farm to Table'],
  ['My last supper--the next course', 'English', 'My Last Supper--The Next Course'],
  ['The no time to cook! book', 'English', 'The No Time to Cook! Book'],
  ['The baby & toddler cookbook', 'English', 'The Baby & Toddler Cookbook'],
  ['Pâtés & terrines', 'English', 'Pâtés & Terrines'],
  ['A farm-to-table year', 'English', 'A Farm-to-Table Year'],
  ['Week in a day', 'English', 'Week in a Day'],
  ['SEVEN STARS COOKBOOK', 'English', 'Seven Stars Cookbook'],
  ['A WEALTH OF INSIGHT', 'English', 'A Wealth of Insight'],
  ['the iPad kitchen', 'English', 'The iPad Kitchen'], // a mixed-case word is kept as written
  // added after the first live run (2026-12-12) showed these going wrong:
  ['The de’ Medici kitchen', 'English', 'The de’ Medici Kitchen'],          // particle with apostrophe stays lower
  ['The Hotel del Coronado cookbook', 'English', 'The Hotel del Coronado Cookbook'],
  ['Better Than Store-bought', 'English', 'Better Than Store-Bought'],       // both parts of a hyphenated compound
]

// must fail: the rule must leave these exactly as they are
const mustKeep = [
  ['The French Laundry Cookbook', 'English'],
  ['The Learned Banqueters Vol. VIII', 'English'],      // roman numerals
  ['NAFC Members’ Cookbook', 'English'],                // short acronym in a mixed title
  ['The Opera Of Bartolomeo Scappi (1570)', 'English'], // never lowers a capitalised word
  ['Champagne-Ardenne', 'French'],
  ['Harold McGee on Food', 'English'],                  // "on" stays lower, McGee untouched
  ['', 'English'],
  // added after the first live run:
  ['Bebidas de Oaxaca', 'English'],                       // foreign particles stay lower
  ['La Cuisine de France', 'English'],
  ['Ile-de-France', 'English'],
  ['Best of Delectable Foods and Dishes from al-Andalus and al-Maghrib', 'English'],
  ['Vegan with a Vengeance, 10th Anniversary Edition', 'English'], // not 10Th
]

// abstain: a person decides (non-English, unknown language, brand styling,
// a long capitalised word inside an otherwise normal title)
const mustAbstain = [
  ['La cuisine immédiate', 'French'],
  ['Breve historia de la gastronomía andaluza', 'Spanish'],
  ["Osmanli imparatorlugu'nda icki uretimi ve tuketimi", 'Turkish'],
  ['Eneko atxa azurmendi', 'Spanish'],
  ['Baked explorations', null],
  ['NOMA', 'English'],
  ['COI', 'English'],
  ['LA CUISINE DE TOUS LES MOIS', 'French'],
  ['YEMEK MUTFAK SINIF', 'Turkish'],
  ['Le CONFISEUR MODERNE', 'French'],
  ['CREOLE The Original Fusion Cusine', 'English'],
  ['wd~50', 'English'],                                   // one lower-case word: styled name
]

// unsure: printed for a person to read; not scored
const unsure = [
  ['THE BBQ BIBLE', 'English'],      // an acronym inside an all-capitals title is lost
  ['Six seasons', 'English'],
  ['Provence-Alpes-Côte d\'Azur', 'French'],
]

let ok = 0, total = 0
const fail = (msg) => console.log('FAIL', msg)
for (const [t, lang, want] of mustChange) {
  total++; const r = fixTitleCase(t, lang)
  if (!r.abstain && r.title === want) ok++; else fail(`change ${JSON.stringify(t)} -> ${JSON.stringify(r)} wanted ${JSON.stringify(want)}`)
}
for (const [t, lang] of mustKeep) {
  total++; const r = fixTitleCase(t, lang)
  if (!r.abstain && r.title === t && !r.changed) ok++; else fail(`keep ${JSON.stringify(t)} -> ${JSON.stringify(r)}`)
}
for (const [t, lang] of mustAbstain) {
  total++; const r = fixTitleCase(t, lang)
  if (r.abstain) ok++; else fail(`abstain ${JSON.stringify(t)} -> ${JSON.stringify(r)}`)
}
for (const [t, lang] of unsure) console.log('UNSURE', JSON.stringify(t), lang, '->', JSON.stringify(fixTitleCase(t, lang)))
console.log(`${ok}/${total} passed`)
if (ok !== total) process.exit(1)
