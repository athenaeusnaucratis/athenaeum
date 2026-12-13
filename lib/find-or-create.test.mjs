// Cases for cleanName(raw) and ilikeExact(name). Written before
// lib/find-or-create.mjs.
//
// cleanName: the form a person or publisher name is saved and looked up in —
// outer spaces trimmed, runs of whitespace inside collapsed to one space.
// ilikeExact: the pattern for .ilike(column, pattern) that matches the name
// itself, case-insensitively, and nothing else (% _ and \ escaped).
// The ilike cases are also run inside Postgres by check-ilike.sql, because
// Postgres decides what a pattern matches, not this file.
// Run: node lib/find-or-create.test.mjs
import { cleanName, ilikeExact, sameName } from './find-or-create.mjs'

let failed = 0, total = 0
const eq = (got, want, label) => {
  total++
  if (got !== want) { failed++; console.log('FAIL', label, '\n  got ', JSON.stringify(got), '\n  want', JSON.stringify(want)) }
}

// cleanName
const names = [
  // must pass
  ['Grant Achatz', 'Grant Achatz'],
  ['  Ten Speed Press ', 'Ten Speed Press'],
  ['Jean  Troisgros', 'Jean Troisgros'],
  ['Stephanie Middleberg MS  RD  CDN', 'Stephanie Middleberg MS RD CDN'],
  ['Phaidon\tPress', 'Phaidon Press'],
  ['Line\nbreak', 'Line break'],
  ['Éditions  Hachette', 'Éditions Hachette'],
  ['Barron’s', 'Barron’s'],              // curly apostrophe kept as typed
  // accents typed as letter + combining mark are saved composed (NFC), so a
  // lookup finds the stored name whichever way it was typed (2026-12-12: 11
  // stored values were decomposed, including both Roger Vergé records)
  ['Jacques Pe' + String.fromCharCode(0x301) + 'pin', 'Jacques P' + String.fromCharCode(0xe9) + 'pin'],
  ['Roger Verge' + String.fromCharCode(0x301), 'Roger Verg' + String.fromCharCode(0xe9)],
  ['Pa' + String.fromCharCode(0x302) + 'te' + String.fromCharCode(0x301) + 's', 'P' + String.fromCharCode(0xe2) + 't' + String.fromCharCode(0xe9) + 's'],
  // must fail (to produce a name): empty for nothing
  ['', ''],
  ['   ', ''],
  [null, ''],
  [undefined, ''],
  // unsure: decided here
  ['W. W. Norton', 'W. W. Norton'],               // inner single spaces kept
  ['Harold Mcgee', 'Harold Mcgee'],               // no case changes: that is a data fix, not a save rule
  ['non breaking', 'non breaking'],          // NBSP is whitespace for this purpose
]
for (const [raw, want] of names) eq(cleanName(raw), want, `cleanName(${JSON.stringify(raw)})`)

// ilikeExact: the escaped pattern text
const pats = [
  ['Grant Achatz', 'Grant Achatz'],
  ['100% Natural', '100\\% Natural'],
  ['J_hn', 'J\\_hn'],
  ['Back\\slash', 'Back\\\\slash'],
  ['%', '\\%'],
  ['_', '\\_'],
  // The REST layer turns * into % and an escaped \* matched nothing in a live
  // test, so * becomes the one-character wildcard _ and sameName() below
  // removes anything that is not the name itself.
  ['5 * Stars', '5 _ Stars'],
]
for (const [raw, want] of pats) eq(ilikeExact(raw), want, `ilikeExact(${JSON.stringify(raw)})`)

// sameName(stored, wanted): the final check on rows the pattern returned.
const same = [
  // must pass
  ['Grant Achatz', 'grant achatz', true],
  ['5 * Stars', '5 * Stars', true],
  ['Éditions Hachette', 'ÉDITIONS HACHETTE', true],
  ['Jean  Troisgros', 'Jean Troisgros', true],     // stored with two spaces: same person
  [' Ten Speed Press', 'Ten Speed Press', true],   // stored untrimmed: same publisher
  ['Roger Verge' + String.fromCharCode(0x301), 'Roger Verg' + String.fromCharCode(0xe9), true], // decomposed vs composed
  ['Roger Verge', 'Roger Verg' + String.fromCharCode(0xe9), false],                             // the accent still counts
  // must fail: what the * wildcard could let through
  ['5 + Stars', '5 * Stars', false],
  ['Phaidon Press', 'Phaidon', false],
  ['John', 'J_hn', false],
  ['', 'x', false],
  [null, 'x', false],
]
for (const [a, b, want] of same) eq(sameName(a, b), want, `sameName(${JSON.stringify(a)}, ${JSON.stringify(b)})`)

console.log(`${total - failed}/${total} passed`)
if (failed) process.exit(1)
