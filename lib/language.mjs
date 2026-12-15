// Normalize language codes / short forms to the same full-name format used by the UI dropdown.
// Accepts 2-letter (ISO 639-1) or 3-letter (ISO 639-2) codes, or full names in any case.
// Cases: lib/language.test.mjs
const LANG_ALIASES = {
  en: 'English', eng: 'English', english: 'English',
  fr: 'French', fre: 'French', fra: 'French', french: 'French',
  de: 'German', ger: 'German', deu: 'German', german: 'German',
  es: 'Spanish', spa: 'Spanish', spanish: 'Spanish',
  it: 'Italian', ita: 'Italian', italian: 'Italian',
  pt: 'Portuguese', por: 'Portuguese', portuguese: 'Portuguese',
  nl: 'Dutch', dut: 'Dutch', nld: 'Dutch', dutch: 'Dutch',
  ru: 'Russian', rus: 'Russian', russian: 'Russian',
  zh: 'Chinese', chi: 'Chinese', zho: 'Chinese', chinese: 'Chinese',
  ja: 'Japanese', jpn: 'Japanese', japanese: 'Japanese',
  ko: 'Korean', kor: 'Korean', korean: 'Korean',
  ar: 'Arabic', ara: 'Arabic', arabic: 'Arabic',
  tr: 'Turkish', tur: 'Turkish', turkish: 'Turkish',
  fa: 'Persian', per: 'Persian', fas: 'Persian', persian: 'Persian',
  he: 'Hebrew', heb: 'Hebrew', hebrew: 'Hebrew',
  el: 'Greek', gre: 'Greek', ell: 'Greek', greek: 'Greek',
  la: 'Latin', lat: 'Latin', latin: 'Latin',
  sv: 'Swedish', swe: 'Swedish', swedish: 'Swedish',
  no: 'Norwegian', nor: 'Norwegian', norwegian: 'Norwegian',
  da: 'Danish', dan: 'Danish', danish: 'Danish',
  fi: 'Finnish', fin: 'Finnish', finnish: 'Finnish',
  pl: 'Polish', pol: 'Polish', polish: 'Polish',
  cs: 'Czech', cze: 'Czech', ces: 'Czech', czech: 'Czech',
  hu: 'Hungarian', hun: 'Hungarian', hungarian: 'Hungarian',
  ro: 'Romanian', rum: 'Romanian', ron: 'Romanian', romanian: 'Romanian',
  th: 'Thai', tha: 'Thai', thai: 'Thai',
  vi: 'Vietnamese', vie: 'Vietnamese', vietnamese: 'Vietnamese',
  id: 'Indonesian', ind: 'Indonesian', indonesian: 'Indonesian',
  hi: 'Hindi', hin: 'Hindi', hindi: 'Hindi',
}

export function normalizeLanguage(raw) {
  if (!raw) return null
  const key = String(raw).trim().toLowerCase()
  if (!key) return null
  return LANG_ALIASES[key] || raw // fall back to whatever was given
}
