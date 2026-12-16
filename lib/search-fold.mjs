// Search text with case and accents ignored: "pepin" finds "Pépin", "oeufs"
// finds "Œufs", "kadin" finds "Kadın". Used by the collection search box.
// Letters that Unicode does not split into a base letter and a mark are mapped by hand.
// Cases: lib/search-fold.test.mjs

const EXTRA = { 'ı': 'i', 'ß': 'ss', 'œ': 'oe', 'æ': 'ae', 'ø': 'o', 'ł': 'l', 'đ': 'd', 'þ': 'th' }

export function fold(s) {
  return String(s ?? '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[ıßœæøłđþ]/g, c => EXTRA[c])
}

export function foldIncludes(text, query) {
  if (text == null) return false
  return fold(text).includes(fold(query))
}
