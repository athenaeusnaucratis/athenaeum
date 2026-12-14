// Clean an ISBN typed or scanned into the ISBN-13 or ISBN-10 field.
// Spaces and hyphens (including the en and em dashes a phone keyboard may put
// in) are removed. What is left must be 13 digits, or for ISBN-10, 9 digits and
// a final digit or X. The check digit is not tested: older books carry
// misprinted ISBNs and the owner records what is printed.
// Returns { value } (the clean ISBN, or null when none was given) or { error }.
// Cases: lib/isbn.test.mjs
export function cleanIsbn(raw, kind) {
  if (raw === null || raw === undefined) return { value: null }
  if (typeof raw !== 'string' && typeof raw !== 'number') return { error: `ISBN-${kind} must be text.` }
  const s = String(raw).replace(/[\s\-\u2010-\u2015]/g, '').toUpperCase()
  if (!s) return { value: null }
  const ok = kind === 13 ? /^\d{13}$/.test(s) : /^\d{9}[\dX]$/.test(s)
  if (!ok) {
    return {
      error: kind === 13
        ? `ISBN-13 must be 13 digits; got "${String(raw).slice(0, 40)}".`
        : `ISBN-10 must be 9 digits and a final digit or X; got "${String(raw).slice(0, 40)}".`,
    }
  }
  return { value: s }
}

// ── Check digits, for ISBNs read by a copyright-page scan ──
// Typed ISBNs are not checked (above). A scan is: the model has been seen to
// make an ISBN-13 by putting 978 before a printed ISBN-10 and keeping its last
// digit, which fails the check. Cases: lib/isbn-check.test.mjs
export function isbn13Ok(s) {
  if (typeof s !== 'string' || !/^\d{13}$/.test(s)) return false
  return [...s].reduce((t, d, i) => t + Number(d) * (i % 2 ? 3 : 1), 0) % 10 === 0
}

export function isbn10Ok(s) {
  if (typeof s !== 'string' || !/^\d{9}[\dX]$/.test(s)) return false
  return [...s].reduce((t, d, i) => t + (d === 'X' ? 10 : Number(d)) * (10 - i), 0) % 11 === 0
}

// The ISBN-13 of a valid ISBN-10 (978 + its first nine digits + a new check digit).
export function isbn13From10(s) {
  if (!isbn10Ok(s)) return null
  const stem = '978' + s.slice(0, 9)
  const sum = [...stem].reduce((t, d, i) => t + Number(d) * (i % 2 ? 3 : 1), 0)
  return stem + ((10 - (sum % 10)) % 10)
}

// The ISBNs a scan keeps: an ISBN-10 as printed; an ISBN-13 only when its check
// digit is right; when there is none, the one worked out from a valid ISBN-10.
export function scannedIsbns({ isbn_13, isbn_10 } = {}) {
  const digits = v => (v === null || v === undefined ? '' : String(v).replace(/[^0-9Xx]/g, '').toUpperCase())
  const raw10 = digits(isbn_10)
  const raw13 = digits(isbn_13)
  const ten = /^\d{9}[\dX]$/.test(raw10) ? raw10 : null
  const thirteen = isbn13Ok(raw13) ? raw13 : (ten ? isbn13From10(ten) : null)
  return { isbn_13: thirteen, isbn_10: ten }
}
