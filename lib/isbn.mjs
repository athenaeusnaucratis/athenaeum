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
