// Cases for lib/person-match.mjs, written before it (2026-12-15). Run: node lib/person-match.test.mjs
// samePerson(found, ours): is a search result's name the same name as ours?
// wikiMatchesPerson(summary, name, bookTitles): is a Wikipedia summary about our cookbook person?
// The name must match AND the short description (or, without one, the first sentence)
// must be about food, or the summary must name one of their books in the catalogue.
import { samePerson, wikiMatchesPerson } from './person-match.mjs'

let fails = 0
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) fails++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  got ${JSON.stringify(got)} want ${JSON.stringify(want)}`}`)
}
const p = (a, b, want) => eq(`samePerson(${JSON.stringify(a)}, ${JSON.stringify(b)})`, samePerson(a, b), want)
const w = (label, summary, name, books, want) =>
  eq(`wiki ${label}`, wikiMatchesPerson(summary, name, books), want)

// samePerson — must pass
p('Jacques Pepin', 'Jacques Pépin', true)
p('JULIA CHILD', 'Julia Child', true)
p('M.F.K. Fisher', 'M. F. K. Fisher', true)
p('MFK Fisher', 'M.F.K. Fisher', true)
p('Yotam  Ottolenghi ', 'Yotam Ottolenghi', true)
p("Patrick O'Connell", 'Patrick OConnell', true)
p('Jean-Georges Vongerichten', 'Jean Georges Vongerichten', true)

// samePerson — must fail (near misses)
p('Julia Childs', 'Julia Child', false)
p('Child', 'Julia Child', false)
p('Julia Child Foundation', 'Julia Child', false)
p('Jenkins', 'Steven Jenkins', false)
p('Mark Bitman', 'Mark Bittman', false)
p('Anne Taylor', 'Ann Taylor', false)
p('', 'Julia Child', false)
p(null, 'Julia Child', false)

// wikiMatchesPerson — must pass
w('chef by description', { type: 'standard', title: 'Jacques Pépin', description: 'French chef', extract: 'Jacques Pépin is a French chef, author and television personality.' }, 'Jacques Pepin', [], true)
w('food writer, initials', { type: 'standard', title: 'M. F. K. Fisher', description: 'American food writer', extract: 'Mary Frances Kennedy Fisher was an American food writer.' }, 'M.F.K. Fisher', [], true)
w('cookery writer', { type: 'standard', title: 'Claudia Roden', description: 'British cookery writer', extract: 'Claudia Roden is an Egyptian-born British cookery writer.' }, 'Claudia Roden', [], true)
w('disambiguated title', { type: 'standard', title: 'Steven Jenkins (cheesemonger)', description: 'American cheesemonger and author', extract: 'Steven Jenkins is an American cheesemonger.' }, 'Steven Jenkins', [], true)
w('no description, food in first sentence', { type: 'standard', title: 'Nigel Slater', description: '', extract: 'Nigel Slater is an English food writer, journalist and broadcaster. He was born in Wolverhampton.' }, 'Nigel Slater', [], true)
w('writer, but names their book', { type: 'standard', title: 'Anna Thomas', description: 'American writer and filmmaker', extract: 'Anna Thomas is an American writer best known for The Vegetarian Epicure.' }, 'Anna Thomas', ['The Vegetarian Epicure'], true)

// wikiMatchesPerson — must fail
w('Steven Jenkins the cricketer', { type: 'standard', title: 'Steven Jenkins', description: 'English cricketer', extract: 'Steven Jenkins is an English former cricketer.' }, 'Steven Jenkins', ['The Cheese Primer'], false)
w('surname Baker is not food', { type: 'standard', title: 'Jenny Baker', description: 'British politician', extract: 'Jenny Baker is a British politician.' }, 'Jenny Baker', [], false)
w('surname Baker, no description', { type: 'standard', title: 'Jenny Baker', description: '', extract: 'Jenny Baker is a British politician. She was elected in 2019.' }, 'Jenny Baker', [], false)
w('surname Cook is not food',{ type: 'standard', title: 'Robin Cook', description: 'British politician (1946–2005)', extract: 'Robin Cook was a British Labour Party politician.' }, 'Robin Cook', [], false)
w('Cooke in the first sentence is not food', { type: 'standard', title: 'Sam Cooke', description: 'American singer', extract: 'Samuel Cook, known as Sam Cooke, was an American singer.' }, 'Sam Cooke', [], false)
w('other name, food description', { type: 'standard', title: 'Julia Child Foundation', description: 'Foundation for culinary education', extract: 'The Julia Child Foundation supports culinary education.' }, 'Julia Child', [], false)
w('disambiguation page', { type: 'disambiguation', title: 'Steven Jenkins', description: '', extract: 'Steven Jenkins may refer to: Steven Jenkins (cheesemonger)' }, 'Steven Jenkins', [], false)
w('writer, book not named', { type: 'standard', title: 'Anna Thomas', description: 'American novelist', extract: 'Anna Thomas is an American novelist.' }, 'Anna Thomas', ['The Vegetarian Epicure'], false)
w('one-word book title does not count', { type: 'standard', title: 'Ann Home', description: 'American actress', extract: 'Ann Home is an American actress who returned home in 1990.' }, 'Ann Home', ['Home'], false)
w('missing summary', null, 'Julia Child', [], false)

// unsure — printed, not counted
const unsure = [
  ['samePerson Jr', () => samePerson('Steven Jenkins Jr.', 'Steven Jenkins')],
  ['samePerson surname only', () => samePerson('Pépin', 'Jacques Pépin')],
  ['samePerson maiden name', () => samePerson('Julia McWilliams Child', 'Julia Child')],
  ['wiki food only after first sentence', () => wikiMatchesPerson({ type: 'standard', title: 'Ed Smith', description: '', extract: 'Ed Smith is a former footballer. He now runs a restaurant in Leeds.' }, 'Ed Smith', [])],
]
for (const [name, fn] of unsure) console.log(`unsure ${name}: ${JSON.stringify(fn())}`)

if (fails) { console.log(`\n${fails} failed`); process.exit(1) }
console.log('\nall cases pass')
