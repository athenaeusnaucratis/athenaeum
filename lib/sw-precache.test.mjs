// The offline cache (public/sw.js) must list only public pages. A page that
// sends signed-out visitors to /login would be cached as the login redirect.
// Owner-only pages are found from the code: every app/**/page.js that calls
// redirect('/login'). Run: node lib/sw-precache.test.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, dirname, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
let failed = 0
const check = (name, ok, detail = '') => { if (!ok) { failed++; console.log(`FAIL ${name} ${detail}`) } }

// app/location/[loc]/page.js -> /location/[loc]
export function routeOf(file) {
  const parts = relative(join(root, 'app'), dirname(file)).split(sep).filter(p => p && !/^\(.*\)$/.test(p))
  return '/' + parts.join('/')
}
// True when path is the route itself or below it; [seg] matches one segment.
export function underRoute(path, route) {
  const segs = route.split('/').filter(Boolean)
  const body = segs.map(s => (/^\[.*\]$/.test(s) ? '[^/]+' : s.replace(/[.*+?^${}()|\\]/g, '\\$&'))).join('/')
  return new RegExp(`^/${body}(/.*)?$`).test(path.replace(/\/+$/, '') || '/') || (route === '/' && path === '/')
}

// ── matcher cases (written before underRoute) ──
const owner = ['/add', '/admin', '/location', '/location/[loc]', '/chefs/new']
const hit = p => owner.some(r => underRoute(p, r))
// must pass (public)
for (const p of ['/', '/collection', '/books/abc', '/chefs', '/chefs/123', '/authors', '/about', '/publishers/x'])
  check(`public: ${p}`, !hit(p))
// must fail (owner-only)
for (const p of ['/add', '/add/', '/admin', '/location', '/location/kitchen', '/location/kitchen/', '/chefs/new', '/add/scan'])
  check(`owner: ${p}`, hit(p))
// near misses that must stay public
for (const p of ['/address', '/administer', '/locations', '/chefs/newest', '/chefs/new-york'])
  check(`near miss: ${p}`, !hit(p))
// unsure: printed for review, no verdict
console.log(`unsure  /add?x=1 -> ${hit('/add?x=1')} (query strings are not in the precache list)`)

// ── the real check ──
const pages = []
const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f === 'page.js') pages.push(p) } }
walk(join(root, 'app'))
const ownerRoutes = pages.filter(p => /redirect\(\s*['"]\/login['"]\s*\)/.test(readFileSync(p, 'utf8'))).map(routeOf)
check('owner-only pages were found', ownerRoutes.length > 0, `(found ${ownerRoutes.length})`)
check('/add is among them', ownerRoutes.includes('/add'), JSON.stringify(ownerRoutes))

const sw = readFileSync(join(root, 'public', 'sw.js'), 'utf8')
const listText = sw.match(/const PRECACHE\s*=\s*(\[[^\]]*\])/)?.[1]
check('PRECACHE list readable', !!listText)
const precache = listText ? JSON.parse(listText.replace(/'/g, '"')) : []
for (const p of precache) {
  const bad = ownerRoutes.filter(r => underRoute(p, r))
  check(`precache ${p} is public`, bad.length === 0, `(owner route ${bad.join(', ')})`)
  check(`precache ${p} is not /login`, !underRoute(p, '/login'))
}
// The cache name must change when the list changes, or browsers keep the old entries.
check('cache renamed from athenaeum-v5', !/CACHE_NAME = 'athenaeum-v5'/.test(sw))

if (failed) { console.log(`${failed} failed`); process.exit(1) }
console.log(`all passed (owner-only pages: ${ownerRoutes.join(', ')}; precache: ${precache.join(', ')})`)
