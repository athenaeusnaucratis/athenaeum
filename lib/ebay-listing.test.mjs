// Fixture for judgeEbayTitle(title, book). Written before the matcher.
// eBay item summaries carry only a free-form title (no author, publisher or year fields),
// so the title alone must show the same work and the same year.
// Titles marked (real) come from eBay Browse API results, 2026-12-10; the rest are constructed.
// Run: node lib/ebay-listing.test.mjs
import { judgeEbayTitle } from './ebay-listing.mjs'

const LEAGUE = { title: 'The Junior League Recipe Book', year: 1930 }
const FANNIE = { title: 'The Fannie Farmer Junior Cook Book', year: 1942 }
const ESCOFFIER = { title: 'The Escoffier Cook Book', year: 1945 }
const PASTEUR = { title: 'Études Sur le Vin', year: 1873 }

const cases = [
  // ── must keep
  ['keep', 'real: league name first, title, 1st ed, year', LEAGUE, 'Junior League of Los Angeles / Junior League Recipe Book Compiled 1st ed 1930'],
  ['keep', 'title then year', LEAGUE, 'The Junior League Recipe Book 1930 Los Angeles'],
  ['keep', 'year first', LEAGUE, '1930 THE JUNIOR LEAGUE RECIPE BOOK Privately Printed Los Angeles'],
  ['keep', 'year in parentheses', FANNIE, 'The Fannie Farmer Junior Cook Book (1942) Wilma Lord Perkins Hardcover'],
  ['keep', 'leading article dropped', ESCOFFIER, 'Escoffier Cook Book 1945 Crown Publishers First American'],
  ['keep', 'accents and case folded', PASTEUR, 'PASTEUR Etudes sur le vin 1873 Savy Paris'],
  ['keep', 'apostrophe-free year form "1st printing 1942"', FANNIE, 'Fannie Farmer Junior Cook Book 1st printing 1942 Little Brown'],

  // ── must reject
  ['reject', 'real: other league, other year', LEAGUE, '1933 GREAT FALLS JUNIOR SERVICE LEAGUE COOK BOOK COOKBOOK, GREAT FALLS, MT'],
  ['reject', 'real: other League book, no year', LEAGUE, 'Gourmet LA Junior League of Los Angeles Hardcover COOKBOOK Fancy Elegant Recipes'],
  ['reject', 'real: other League book, other year', LEAGUE, 'Gourmet LA:  Junior League of Los Angeles, Hardcover, 1988, First Edition B325'],
  ['reject', 'real: title words scattered', LEAGUE, 'Sassafras The Ozarks Cookbook Vintage Junior League Spiral Bound Recipe Book'],
  ['reject', 'right title, no year', LEAGUE, 'The Junior League Recipe Book Los Angeles Vintage'],
  ['reject', 'right title, other year', FANNIE, 'The Fannie Farmer Junior Cook Book 1957 Revised'],
  ['reject', 'right title and year, reprint', FANNIE, 'Fannie Farmer Junior Cook Book 1942 facsimile reprint'],
  ['reject', 'right title and year, reprint publisher', PASTEUR, 'Etudes sur le vin 1873 Hachette Livre BnF'],
  ['reject', 'decade, not year', LEAGUE, 'Junior League Recipe Book 1930s vintage'],
  ['reject', 'year only as part of a number', LEAGUE, 'Junior League Recipe Book item 19305'],
  ['reject', 'title is part of a longer title', ESCOFFIER, 'The Escoffier Cook Book Companion 1945'],
  ['reject', 'near-miss: one title word missing', FANNIE, 'Fannie Farmer Cook Book 1942'],
  ['reject', 'lot of several books', LEAGUE, 'Lot of 5 Junior League Recipe Book 1930 1965 1972 cookbooks'],
  ['reject', 'empty title', LEAGUE, ''],

  // ── unsure: expected value is the rule's choice
  ['unsure:keep', 'two years, one is the book\'s (later printing noted)', FANNIE, 'Fannie Farmer Junior Cook Book 1942 copyright 1945 printing'],
  ['unsure:reject', 'title words in order but with a word between', LEAGUE, 'Junior League Favorite Recipe Book 1930'],
  ['unsure:keep', 'title followed by place name', LEAGUE, 'Junior League Recipe Book Los Angeles 1930 rare'],
]

let bad = 0
for (const [expect, name, book, title] of cases) {
  const { keep, reason } = judgeEbayTitle(title, book)
  const ok = keep === expect.endsWith('keep')
  if (!ok) bad++
  console.log(`${ok ? 'ok  ' : 'FAIL'} [${expect}] ${name} -> ${keep ? 'keep' : 'reject'} (${reason})`)
}
console.log(`\n${cases.length - bad}/${cases.length} as expected`)
process.exit(bad ? 1 : 0)
