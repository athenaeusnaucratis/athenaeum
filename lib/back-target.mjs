// Where "← Back" goes when the visitor arrived straight on a page: a detail page goes up to
// its section's index, everything else goes home. Cases: lib/back-target.test.mjs
const SECTIONS = {
  books: { href: '/collection', label: 'All books' },
  authors: { href: '/authors', label: 'Authors' },
  chefs: { href: '/chefs', label: 'Chefs' },
  publishers: { href: '/publishers', label: 'Publishers' },
  genre: { href: '/genre', label: 'Categories' },
  language: { href: '/language', label: 'Languages' },
  collections: { href: '/collections', label: 'Collections' },
  location: { href: '/location', label: 'Locations' },
}
const HOME = { href: '/', label: 'Home' }

export function parentOf(pathname) {
  // First segment is the section; a non-empty second segment makes it a detail page.
  const m = /^\/([^/]+)\/([^/]+)/.exec(pathname || '')
  if (!m) return HOME
  return Object.hasOwn(SECTIONS, m[1]) ? SECTIONS[m[1]] : HOME
}
