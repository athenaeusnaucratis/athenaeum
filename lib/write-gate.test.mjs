// Cases for lib/write-gate.mjs, written before it (2026-12-12). Run: node lib/write-gate.test.mjs
// writeGate({ method, pathname, headers, user, aal, ownerId }) -> null (let through) | 401 | 403 | 'aal2'.
// Every non-GET request to /api/ needs the owner's session. No header opens the gate:
// the two old bypasses (Vercel's cron header and a Bearer token) must be refused.
import { writeGate, needsSession, ownerCheck } from './write-gate.mjs'

let fails = 0
const eq = (name, got, want) => { const ok = got === want; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  got ${got} want ${want}`}`) }
const OWNER = 'a1b2c3d4-0000-4000-8000-000000000001'
const owner = { id: OWNER }
const other = { id: 'ffffffff-0000-4000-8000-000000000002' }
const g = (method, pathname, user = null, headers = {}, ownerId = OWNER) => writeGate({ method, pathname, headers, user, ownerId })

// must pass: let through
eq('GET API, signed out', g('GET', '/api/books'), null)
eq('HEAD API, signed out', g('HEAD', '/api/books/1'), null)
eq('GET page, signed out', g('GET', '/about'), null)
eq('POST API as owner', g('POST', '/api/books', owner), null)
eq('PATCH API as owner', g('PATCH', '/api/books/1', owner), null)
eq('DELETE API as owner', g('DELETE', '/api/books/1', owner), null)
eq('POST to a page, not an API route', g('POST', '/login'), null)
eq('near-miss path /apiary is not the API', g('POST', '/apiary'), null)
eq('owner id stored with spaces', g('POST', '/api/books', owner, {}, `  ${OWNER} `), null)

// must fail: refused
eq('POST signed out', g('POST', '/api/books'), 401)
eq('PATCH signed out', g('PATCH', '/api/books/1'), 401)
eq('DELETE signed out', g('DELETE', '/api/books/1'), 401)
eq('PUT signed out', g('PUT', '/api/collections'), 401)
eq('lower-case method signed out', g('post', '/api/books'), 401)
eq('signed out with the Vercel cron header', g('POST', '/api/books', null, { 'x-vercel-cron': '1' }), 401)
eq('signed out with a Bearer token', g('POST', '/api/books', null, { authorization: 'Bearer anything' }), 401)
eq('signed out with "Bearer undefined"', g('POST', '/api/ping', null, { authorization: 'Bearer undefined' }), 401)
eq('cron path is not exempt', g('POST', '/api/ping'), 401)
eq('signed in, not the owner', g('POST', '/api/books', other), 403)
eq('other account with both bypass headers', g('DELETE', '/api/books/1', other, { 'x-vercel-cron': '1', authorization: 'Bearer x' }), 403)
eq('owner id null: nobody may write', g('POST', '/api/books', owner, {}, null), 403)
{
  // No ownerId argument at all: the gate falls back to OWNER_USER_ID, here removed.
  const saved = process.env.OWNER_USER_ID
  delete process.env.OWNER_USER_ID
  eq('OWNER_USER_ID missing from the environment', writeGate({ method: 'POST', pathname: '/api/books', headers: {}, user: owner }), 403)
  process.env.OWNER_USER_ID = OWNER
  eq('OWNER_USER_ID from the environment, owner signed in', writeGate({ method: 'POST', pathname: '/api/books', headers: {}, user: owner }), null)
  if (saved === undefined) delete process.env.OWNER_USER_ID; else process.env.OWNER_USER_ID = saved
}
eq('owner id blank: nobody may write', g('POST', '/api/books', owner, {}, '   '), 403)
eq('user without an id', g('POST', '/api/books', {}), 403)

// Owner-only reads (2026-12-12): /api/isbn/ looks books up on Google Books and Open
// Library for whoever asks, and only the owner's Add page uses it.
eq('ISBN lookup, owner', g('GET', '/api/isbn/9780141187761', owner), null)
eq('ISBN lookup, signed out', g('GET', '/api/isbn/9780141187761'), 401)
eq('ISBN lookup HEAD, signed out', g('HEAD', '/api/isbn/9780141187761'), 401)
eq('ISBN lookup, other account', g('GET', '/api/isbn/9780141187761', other), 403)
eq('ISBN lookup with a Bearer token, signed out', g('GET', '/api/isbn/1', null, { authorization: 'Bearer x' }), 401)
eq('near-miss path /api/isbnx/ is not the lookup', g('GET', '/api/isbnx/1'), null)
eq('other API reads stay public', g('GET', '/api/ping'), null)
eq('needsSession: ISBN lookup GET', needsSession({ method: 'GET', pathname: '/api/isbn/1' }), true)
eq('needsSession: public API GET', needsSession({ method: 'GET', pathname: '/api/books' }), false)
eq('needsSession: API write', needsSession({ method: 'POST', pathname: '/api/books' }), true)
eq('needsSession: page GET', needsSession({ method: 'GET', pathname: '/about' }), false)

// Owner-only read (2026-12-15): the collection's total value, shown only on the
// owner's home page. Valuations are otherwise public, so per-book value reads stay open.
eq('collection total, owner', g('GET', '/api/stats/value', owner), null)
eq('collection total, signed out', g('GET', '/api/stats/value'), 401)
eq('collection total HEAD, signed out', g('HEAD', '/api/stats/value'), 401)
eq('collection total, other account', g('GET', '/api/stats/value', other), 403)
eq('collection total with a trailing slash, signed out', g('GET', '/api/stats/value/'), 401)
eq('near-miss: a book\'s value history stays public', g('GET', '/api/books/1/value'), null)
eq('near-miss: /api/statsx/value is not the total', g('GET', '/api/statsx/value'), null)
eq('needsSession: collection total GET', needsSession({ method: 'GET', pathname: '/api/stats/value' }), true)

// Two-step sign-in (2026-12-16), written before the change. Once the owner has a
// verified authenticator factor, a session signed in with the password alone
// (aal1) is refused with 'aal2'; the session must have the code too (aal2).
// Before any factor is verified, the password session still works, so setting
// the authenticator up is possible.
const m = (method, pathname, user, aal) => writeGate({ method, pathname, headers: {}, user, aal, ownerId: OWNER })
const totp = (status) => ({ id: 'f-' + status, factor_type: 'totp', status })
const ownerWith = (...factors) => ({ id: OWNER, factors })
// must pass
eq('aal: owner, no factor, password only', m('POST', '/api/books', owner, 'aal1'), null)
eq('aal: owner, factors empty, password only', m('POST', '/api/books', ownerWith(), 'aal1'), null)
eq('aal: owner, only an unverified factor (set-up not finished)', m('POST', '/api/books', ownerWith(totp('unverified')), 'aal1'), null)
eq('aal: owner, verified factor, code given', m('POST', '/api/books', ownerWith(totp('verified')), 'aal2'), null)
eq('aal: owner, verified factor, code given, ISBN read', m('GET', '/api/isbn/1', ownerWith(totp('verified')), 'aal2'), null)
eq('aal: public read needs no code', m('GET', '/api/books', ownerWith(totp('verified')), 'aal1'), null)
eq('aal: page post is not the API', m('POST', '/login', ownerWith(totp('verified')), 'aal1'), null)
// must fail
eq('aal: owner, verified factor, password only', m('POST', '/api/books', ownerWith(totp('verified')), 'aal1'), 'aal2')
eq('aal: owner, verified factor, level unknown', m('PATCH', '/api/books/1', ownerWith(totp('verified')), undefined), 'aal2')
eq('aal: owner, verified factor, level null', m('DELETE', '/api/books/1', ownerWith(totp('verified')), null), 'aal2')
eq('aal: near miss "AAL2" is not aal2', m('POST', '/api/books', ownerWith(totp('verified')), 'AAL2'), 'aal2')
eq('aal: near miss "aal3" is not aal2', m('POST', '/api/books', ownerWith(totp('verified')), 'aal3'), 'aal2')
eq('aal: verified plus unverified, password only', m('POST', '/api/books', ownerWith(totp('unverified'), totp('verified')), 'aal1'), 'aal2')
eq('aal: owner-only read, password only', m('GET', '/api/stats/value', ownerWith(totp('verified')), 'aal1'), 'aal2')
eq('aal: another account with the code is still refused', m('POST', '/api/books', { ...other, factors: [totp('verified')] }, 'aal2'), 403)
eq('aal: signed out, a level passed in', m('POST', '/api/books', null, 'aal2'), 401)
// ownerCheck: the same rule for the owner-only pages and routes (no path involved)
eq('ownerCheck: owner with the code', ownerCheck({ user: ownerWith(totp('verified')), aal: 'aal2', ownerId: OWNER }), null)
eq('ownerCheck: owner, password only, no factor yet', ownerCheck({ user: owner, aal: 'aal1', ownerId: OWNER }), null)
eq('ownerCheck: owner, password only, factor set up', ownerCheck({ user: ownerWith(totp('verified')), aal: 'aal1', ownerId: OWNER }), 'aal2')
eq('ownerCheck: signed out', ownerCheck({ user: null, aal: null, ownerId: OWNER }), 401)
eq('ownerCheck: another account', ownerCheck({ user: other, aal: 'aal2', ownerId: OWNER }), 403)

// unsure, printed only
console.log('unsure  aal: factors not a list, password only ->', m('POST', '/api/books', { id: OWNER, factors: 'verified' }, 'aal1'))
console.log('unsure  aal: status "Verified" (capital) ->', m('POST', '/api/books', ownerWith(totp('Verified')), 'aal1'))
console.log('unsure  OPTIONS signed out ->', g('OPTIONS', '/api/books'))
console.log('unsure  POST to bare /api signed out ->', g('POST', '/api'))

console.log(fails ? `\n${fails} failed` : '\nall passed')
process.exit(fails ? 1 : 0)
