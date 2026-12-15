// Cases for normalizeLanguage (lib/language.mjs), written before the Library of Congress fix (audit code W7).
// The LoC fallback in app/api/books/[id]/metadata used to cut a full language name to its first two letters
// ("Swedish" -> "sw") before normalizing. It now passes the full name through normalizeLanguage.
// Run: node lib/language.test.mjs
import { normalizeLanguage } from './language.mjs'

let bad = 0, n = 0
const eq = (group, name, got, want) => {
  n++
  const ok = got === want
  if (!ok) bad++
  console.log(`${ok ? 'ok  ' : 'FAIL'} [${group}] ${name} -> ${JSON.stringify(got)}${ok ? '' : ` (want ${JSON.stringify(want)})`}`)
}

// ── must pass: full names as the Library of Congress gives them
eq('pass', 'Swedish', normalizeLanguage('Swedish'), 'Swedish')
eq('pass', 'Greek', normalizeLanguage('Greek'), 'Greek')
eq('pass', 'Polish', normalizeLanguage('Polish'), 'Polish')
eq('pass', 'Czech', normalizeLanguage('Czech'), 'Czech')
eq('pass', 'Persian', normalizeLanguage('Persian'), 'Persian')
eq('pass', 'Indonesian', normalizeLanguage('Indonesian'), 'Indonesian')
eq('pass', 'English', normalizeLanguage('English'), 'English')
eq('pass', 'upper case', normalizeLanguage('FRENCH'), 'French')
eq('pass', 'spaces trimmed', normalizeLanguage('  Turkish '), 'Turkish')
// codes still work (Open Library and Google Books give codes)
eq('pass', 'ISO 639-1 code', normalizeLanguage('en'), 'English')
eq('pass', 'MARC code', normalizeLanguage('swe'), 'Swedish')
eq('pass', 'MARC code fre', normalizeLanguage('fre'), 'French')

// ── must fail: the two-letter cuts the old code stored must not pass as the language
eq('fail', '"sw" (cut from Swedish) is not Swedish', normalizeLanguage('sw') === 'Swedish', false)
eq('fail', '"gr" (cut from Greek) is not Greek', normalizeLanguage('gr') === 'Greek', false)
eq('fail', '"po" (cut from Polish) is not Polish', normalizeLanguage('po') === 'Polish', false)
eq('fail', '"in" (cut from Indonesian) is not Indonesian', normalizeLanguage('in') === 'Indonesian', false)
eq('fail', 'empty is null', normalizeLanguage(''), null)
eq('fail', 'blank is null', normalizeLanguage('   '), null)
eq('fail', 'null is null', normalizeLanguage(null), null)

// ── unsure: names outside the list pass through unchanged
console.log('unsure', JSON.stringify(normalizeLanguage('Ottoman Turkish')), JSON.stringify(normalizeLanguage('ota')), JSON.stringify(normalizeLanguage('Swahili')))

console.log(`\n${n - bad}/${n} passed`)
process.exit(bad ? 1 : 0)
