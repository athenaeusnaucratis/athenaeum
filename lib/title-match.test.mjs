// Cases for lib/title-match.mjs, written before it (2026-12-15). Run: node lib/title-match.test.mjs
// sameTitle(found, ours): is a search result the same work as our book?
// fillBlanks(result, record, keyedBy): copy a source's fields into blanks; a source
// found by title alone may not supply edition fields (ISBN, year, pages, publisher, cover).
import { sameTitle, fillBlanks, EDITION_FIELDS } from './title-match.mjs'

let fails = 0
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) fails++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  got ${JSON.stringify(got)} want ${JSON.stringify(want)}`}`)
}
const t = (a, b, want) => eq(`sameTitle(${JSON.stringify(a)}, ${JSON.stringify(b)})`, sameTitle(a, b), want)

// must pass: the same work
t('Silver Spoon', 'The Silver Spoon', true)
t('Mastering the art of French cooking', 'Mastering the Art of French Cooking', true)
t('Jerusalem: A Cookbook', 'Jerusalem', true)
t('Salt Fat Acid Heat', 'Salt, Fat, Acid, Heat', true)
t('LAROUSSE GASTRONOMIQUE', 'Larousse Gastronomique', true)
t("Cooks Illustrated", "Cook's Illustrated", true)
t("Jacques Pepin's Table", "Jacques Pépin's Table", true)
t('Bread and Butter', 'Bread & Butter', true)
t('Plenty - Vibrant Vegetable Recipes', 'Plenty: Vibrant Vegetable Recipes', true)
t('Ottolenghi: The Cookbook', 'Ottolenghi', true)
t('Cooking!', 'Cooking', true)
t('The Learned Banqueters Vol. V', 'The Learned Banqueters Vol. V', true)

// must fail: a different work or a different volume
t('Italian Cooking Volume 2', 'Italian Cooking', false)
t('Italian Cooking: Volume 2', 'Italian Cooking', false)
t('Italian Cooking (Volume 2)', 'Italian Cooking', false)
t('Soup for the Soul: 100 Recipes', 'Soup', false)
t('Cooking for Two', 'Two', false)
t('The Learned Banqueters Vol. I', 'The Learned Banqueters Vol. V', false)
t('Mastering the Art of French Cooking', 'French Cooking', false)
t('Baking with Julia', 'Baking', false)
t('The Joy of Cooking Christmas Cookies', 'The Joy of Cooking', false)
t('Thai Street Food', 'Thai Food', false)
t('The Silver Spoon for Children', 'The Silver Spoon', false)
t('Spain: A Culinary Road Trip', 'Spain: Recipes and Traditions', false) // same main title, two different subtitles
t('', 'Anything', false)
t('Anything', '', false)
t(null, null, false)
t('The', 'The', false) // nothing left once the article goes

// fillBlanks: blanks only; title-found sources never supply edition fields
const rec = { title: 'X', subtitle: 'Sub', author: 'A. Cook', description: 'D', language: 'en',
  isbn_13: '9780000000002', isbn_10: '0000000000', publication_year: 1999, page_count: 300,
  publisher: 'Pub', cover_image_url: 'https://c/1.jpg' }
eq('isbn-found record fills everything', fillBlanks({}, rec, 'isbn'), rec)
eq('title-found record fills only work fields',
  fillBlanks({}, rec, 'title'),
  { title: 'X', subtitle: 'Sub', author: 'A. Cook', description: 'D', language: 'en' })
eq('never overwrites a value already found',
  fillBlanks({ description: 'first' }, { description: 'second' }, 'isbn'), { description: 'first' })
eq('null and empty values are not copied',
  fillBlanks({}, { description: null, subtitle: '', author: 'B' }, 'isbn'), { author: 'B' })
eq('title-found ISBN does not fill a missing ISBN-13 next to an ISBN-found ISBN-10',
  fillBlanks({ isbn_10: '0674996321' }, { isbn_13: '9780674996731' }, 'title'), { isbn_10: '0674996321' })
eq('unknown keyedBy is treated as title', fillBlanks({}, { isbn_13: '9780000000002', subtitle: 'S' }, undefined), { subtitle: 'S' })
eq('NaN (a failed parseInt) is not copied and leaves the field blank for a later source',
  fillBlanks(fillBlanks({}, { publication_year: NaN }, 'isbn'), { publication_year: 1999 }, 'isbn'), { publication_year: 1999 })
eq('fillBlanks does not change its input', (() => { const r = {}; fillBlanks(r, rec, 'isbn'); return r })(), {})
eq('edition fields list', [...EDITION_FIELDS].sort(), ['cover_image_url', 'isbn_10', 'isbn_13', 'page_count', 'publication_year', 'publisher'])

// unsure, printed only
console.log('unsure  "The Learned Banqueters, Volume VII" vs "The Learned Banqueters Vol. VII" ->', sameTitle('The Learned Banqueters, Volume VII', 'The Learned Banqueters Vol. VII'))
console.log('unsure  "Spain: Recipes and Traditions" vs "Spain" ->', sameTitle('Spain: Recipes and Traditions', 'Spain'))
console.log('unsure  "Le Guide Culinaire" vs "The Guide Culinaire" ->', sameTitle('Le Guide Culinaire', 'The Guide Culinaire'))

console.log(fails ? `\n${fails} failed` : '\nall passed')
process.exit(fails ? 1 : 0)
