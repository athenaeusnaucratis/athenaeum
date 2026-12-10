// Decide whether a listing describes a copy signed by the author, and whether it can price a book
// that is (or is not) signed. Fixture: lib/signed-listing.test.mjs
import { fold } from './antiquarian-listing.mjs'

// Whole words only: "designed" and "Signet" are not signatures.
const SIGNED = /\b(signed|inscribed|autographed|autograph)\b/
// Wording that mentions a signature without the copy being signed by its author.
const NOT_AUTHOR = /\b(unsigned|not signed|facsimile signature|printed signature|signed bookplate|signed by (the )?(illustrator|photographer|editor|translator|previous owner|former owner))\b/

export const isSignedCopy = text => {
  const t = fold(text)
  return SIGNED.test(t) && !NOT_AUTHOR.test(t)
}

/**
 * @param {string} text  listing title (and description, where there is one)
 * @param {boolean} bookIsSigned
 * @returns {{keep:boolean, reason:string}}
 */
export function judgeSigned(text, bookIsSigned) {
  const signed = isSignedCopy(text)
  if (bookIsSigned) return signed ? { keep: true, reason: 'signed copy' } : { keep: false, reason: 'not a signed copy' }
  return signed ? { keep: false, reason: 'signed copy, book is unsigned' } : { keep: true, reason: 'unsigned copy' }
}
