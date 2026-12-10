// Cases for parentOf(pathname): where "← Back" goes when the tab has no earlier page of the site.
// Run: node lib/back-target.test.mjs
import { parentOf } from './back-target.mjs'

const HOME = { href: '/', label: 'Home' }
const cases = [
  // must pass: a detail page goes up to its index
  ['/books/9db65824-6410-42d5-813a-1909ddfbbc0e', { href: '/collection', label: 'All books' }],
  ['/authors/abc', { href: '/authors', label: 'Authors' }],
  ['/chefs/abc', { href: '/chefs', label: 'Chefs' }],
  ['/chefs/new', { href: '/chefs', label: 'Chefs' }],
  ['/publishers/abc', { href: '/publishers', label: 'Publishers' }],
  ['/genre/abc', { href: '/genre', label: 'Categories' }],
  ['/language/French', { href: '/language', label: 'Languages' }],
  ['/collections/abc', { href: '/collections', label: 'Collections' }],
  ['/location/Paris', { href: '/location', label: 'Locations' }],
  // must pass: an index page goes home
  ['/authors', HOME],
  ['/collection', HOME],
  ['/about', HOME],
  ['/antiquarian', HOME],
  ['/genre', HOME],
  // must fail to match a section (near-misses): these go home, not to a section index
  ['/authorsx/1', HOME],
  ['/book/abc', HOME],
  ['/books', HOME],
  ['/foo/bar', HOME],
  ['/genre/', HOME],
  ['', HOME],
  // unsure: deeper paths and trailing slashes still go to the section index
  ['/authors/abc/', { href: '/authors', label: 'Authors' }],
  ['/books/abc/edit', { href: '/collection', label: 'All books' }],
]

let failed = 0
for (const [input, want] of cases) {
  const got = parentOf(input)
  const ok = got.href === want.href && got.label === want.label
  if (!ok) { failed++; console.log('FAIL', JSON.stringify(input), 'got', got, 'want', want) }
}
console.log(`${cases.length - failed}/${cases.length} pass`)
process.exit(failed ? 1 : 0)
