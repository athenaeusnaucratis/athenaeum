// Fixture for publisher-sort.mjs. Run: node lib/publisher-sort.test.mjs
import { publisherFiling } from './publisher-sort.mjs'
import { filingLetter } from './author-sort.mjs'

let fails = 0
const eq = (name, want, wantLetter) => {
  const got = publisherFiling(name)
  const letter = filingLetter(got)
  const ok = got === want && (!wantLetter || letter === wantLetter)
  if (!ok) fails++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${JSON.stringify(name)} → ${JSON.stringify(got)} [${letter}]${ok ? '' : `  want ${JSON.stringify(want)} [${wantLetter ?? '-'}]`}`)
}

// must pass: plain names stay as written
eq('Robert Laffont', 'Robert Laffont', 'R')       // a person's name is not inverted for a publisher
eq('Alfred A. Knopf', 'Alfred A. Knopf', 'A')
eq('Phaidon Press Limited', 'Phaidon Press Limited', 'P')
eq('Simon & Schuster', 'Simon & Schuster', 'S')
eq('Stewart, Tabori & Chang', 'Stewart, Tabori & Chang', 'S')
eq('Éditions du Seuil', 'Éditions du Seuil', 'E')  // accented first letter files under E
// must pass: leading article moves to the end
eq('The Knapp Press', 'Knapp Press, The', 'K')
eq('The Penguin Press', 'Penguin Press, The', 'P')
eq("The Reader's Digest Assoc., INC", "Reader's Digest Assoc., INC, The", 'R')
// must pass: stray spaces tidied
eq('Ten  Speed Press', 'Ten Speed Press', 'T')
eq('Chronicle Books ', 'Chronicle Books', 'C')
eq('The Household Searchlight ', 'Household Searchlight, The', 'H')
// must fail (near misses that must NOT move)
eq('Theatre Books', 'Theatre Books', 'T')          // "The" only as a whole word
eq('Thames & Hudson', 'Thames & Hudson', 'T')
eq('The', 'The', 'T')                              // nothing after it: leave alone
eq('Them Press', 'Them Press', 'T')
eq('Atria Books', 'Atria Books', 'A')              // not "A " article
eq('A Pinch Press', 'A Pinch Press', 'A')          // English "A" not moved (too risky: initials like "A Knopf")
eq('Les Éditions de l’Homme', 'Les Éditions de l’Homme', 'L') // foreign articles left as written
// unsure: kept as written, listed for a person to judge
eq('New York : Pocket Books', 'New York : Pocket Books', 'N')  // place glued to the name in the data
eq('41 Press', '41 Press', '#')
eq('', '', '#')
eq(null, '', '#')

console.log(fails ? `\n${fails} failed` : '\nall passed')
process.exit(fails ? 1 : 0)
