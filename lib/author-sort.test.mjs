// Fixture for lib/author-sort.mjs. Run: node lib/author-sort.test.mjs
// filingName(full_name, sort_name) → the string the A–Z index files the author under.
import { filingName } from './author-sort.mjs'

let fails = 0
const eq = (name, got, want) => {
  const ok = got === want
  if (!ok) fails++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `\n     got  ${JSON.stringify(got)}\n     want ${JSON.stringify(want)}`}`)
}
const f = (full, sort = full) => filingName(full, sort)

// must pass: people filed by surname
eq('first last', f('Auguste Escoffier'), 'Escoffier, Auguste')
eq('hyphenated first name', f('Jean-Pierre Billoux'), 'Billoux, Jean-Pierre')
eq('three-part name', f('Eileen Yin-Fei Lo'), 'Lo, Eileen Yin-Fei')
eq('accented', f('René Redzepi'), 'Redzepi, René')
eq('sort_name already inverted is kept', f('Grant Achatz', 'Achatz, Grant'), 'Achatz, Grant')
eq('inverted sort_name wins over full_name', f('Marcia Adams', 'Adams, Marcia'), 'Adams, Marcia')
eq('two authors: first author surname', f('Shelley Byfield-Riches and Alice Judd'), 'Byfield-Riches, Shelley and Alice Judd')
eq('ampersand pair', f('Julee Rosso & Sheila Lukins'), 'Rosso, Julee & Sheila Lukins')
eq('suffix Jr. stays with surname', f('Martin Luther King Jr.'), 'King, Martin Luther Jr.')

// must fail (must NOT be inverted): organisations, classical names, single names
eq('publisher', f('Alaska Northwest Books'), 'Alaska Northwest Books')
eq('council', f('Conseil National des Arts Culinaires'), 'Conseil National des Arts Culinaires')
eq('test kitchen', f("America's Test Kitchen"), "America's Test Kitchen")
eq('editors of', f('The Editors of Gourmet'), 'Editors of Gourmet, The')
eq('classical "of" name', f('Athenaeus of Naucratis'), 'Athenaeus of Naucratis')
eq('single name', f('Apicius'), 'Apicius')
eq('magazine', f('Sunset Magazine'), 'Sunset Magazine')
eq('institute', f('The Culinary Institute of America'), 'Culinary Institute of America, The')
eq('anonymous', f('Anonymous'), 'Anonymous')

// unsure: particles. Convention used: French/Spanish/Italian "de/di/da" go after the given name;
// Dutch/German "van/von" likewise. "La/Le" capitalised start the surname.
eq('de + La', f('Maxime de La Falaise'), 'La Falaise, Maxime de')
eq('van', f('Ludwig van Beethoven'), 'Beethoven, Ludwig van')
eq('de + surname', f('Frances de Talavera Berger'), 'Talavera Berger, Frances de')
eq('capitalised Del', f('Joe Del Grande'), 'Del Grande, Joe')
eq('Mc kept whole', f('Harold Mcgee'), 'Mcgee, Harold')
eq('Italian Lo', f('Andy Lo Russo'), 'Lo Russo, Andy')
eq('Spanish double surname (not detectable; filed under the last word)', f('Salvador Hernández Cueva'), 'Cueva, Salvador Hernández')

// Found by running the rule over all 534 stored names (2026-12-08):
eq('French "et" pair', f('Pierre-Jean Pébeyre et Jacques Pébeyre'), 'Pébeyre, Pierre-Jean et Jacques Pébeyre')
eq('Italian shared surname "e"', f('Massimiliano e Raffaele Alajmo'), 'Alajmo, Massimiliano e Raffaele')
eq('credentials are not a surname', f('Stephanie Middleberg MS  RD  CDN'), 'Middleberg, Stephanie')
eq('PhD', f('Mary G. Enig PhD'), 'Enig, Mary G.')
eq('surname Ma is not the degree MA', f('Nancy Chih Ma'), 'Ma, Nancy Chih')
eq('classical Arabic name with ibn left as written', f('Ibn Razin al-Tujībī'), 'Ibn Razin al-Tujībī')
eq('classical Arabic name, ibn mid-name', f('Muḥammad ibn al-Ḥasan Ibn al-Karīm'), 'Muḥammad ibn al-Ḥasan Ibn al-Karīm')
eq('a dash is not a name', f('—'), '—')
eq('empty', f('', ''), '')

console.log(fails ? `\n${fails} failed` : '\nall passed')
process.exit(fails ? 1 : 0)
