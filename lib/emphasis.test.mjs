// Cases for splitEmphasis(text): *Title* in stored descriptions and bios
// becomes italics on display. Written before lib/emphasis.mjs.
// Run: node lib/emphasis.test.mjs
import { splitEmphasis } from './emphasis.mjs'

// Render segments as a string so cases are easy to read: <em>…</em>.
const show = text => splitEmphasis(text).map(s => (s.em ? `<em>${s.text}</em>` : s.text)).join('')

const SAUCIER = 'witty book:\n*How to prepare, at your leisure, the three sauces (Brown, White)...\n*How to freeze them in one-meal-size containers,\nready for use...'

const cases = [
  // must pass: real patterns from the 39 descriptions and 41 bios
  ['The *Deipnosophistae* is', 'The <em>Deipnosophistae</em> is'],
  ['edition of *The Learned Banqueters* (*Deipnosophistae*) by', 'edition of <em>The Learned Banqueters</em> (<em>Deipnosophistae</em>) by'],
  ['*Noma 2.0* documents', '<em>Noma 2.0</em> documents'],
  ["Horace's *Ars Poetica*, using", "Horace's <em>Ars Poetica</em>, using"],
  ['writing for *The New York Times*.', 'writing for <em>The New York Times</em>.'],
  ['*A* and *B*', '<em>A</em> and <em>B</em>'],
  ['suggestion of immediacy — *cuisine immédiate* — implies', 'suggestion of immediacy — <em>cuisine immédiate</em> — implies'],
  ["in 1950 as *Il cucchiaio d'argento*, this", "in 1950 as <em>Il cucchiaio d'argento</em>, this"],
  ['drawn from *Vogue*', 'drawn from <em>Vogue</em>'],
  ['French *terroir* — the', 'French <em>terroir</em> — the'],
  ['"*Joy of Cooking*"', '"<em>Joy of Cooking</em>"'],
  ['one line\n*Second Title* here', 'one line\n<em>Second Title</em> here'],

  // must fail: stay exactly as typed
  [SAUCIER, SAUCIER],
  ['5 * 3 = 15', '5 * 3 = 15'],
  ['a*b*c', 'a*b*c'],
  ['* not emphasis *', '* not emphasis *'],
  ['*Deipnosophistae continues the work', '*Deipnosophistae continues the work'],
  ['empty ** here', 'empty ** here'],
  ['price *', 'price *'],
  ['2*3 and 4*5', '2*3 and 4*5'],
  ['*Title on one line\nand the next*', '*Title on one line\nand the next*'],
  ['', ''],

  // unsure: decided here, change the test if you decide otherwise
  ['**bold**', '**bold**'],            // no double stars in the data; left alone
  ['* item one', '* item one'],        // a bullet, not emphasis
  ['word*Title* next', 'word*Title* next'], // opener inside a word: left alone
  ['the *Title*s of', 'the *Title*s of'],   // closer inside a word: left alone
  ['(*Gourmet*, 1941)', '(<em>Gourmet</em>, 1941)'],
]

let failed = 0
for (const [input, want] of cases) {
  const got = show(input)
  if (got !== want) { failed++; console.log('FAIL', JSON.stringify(input), '\n  got ', JSON.stringify(got), '\n  want', JSON.stringify(want)) }
}
// The segments must always join back to the input minus the removed stars.
const sample = 'The *Deipnosophistae* and (*Times*) and 5 * 3'
const joined = splitEmphasis(sample).map(s => s.text).join('')
if (joined !== 'The Deipnosophistae and (Times) and 5 * 3') { failed++; console.log('FAIL join', JSON.stringify(joined)) }
console.log(`${cases.length + 1 - failed}/${cases.length + 1} passed`)
if (failed) process.exit(1)
