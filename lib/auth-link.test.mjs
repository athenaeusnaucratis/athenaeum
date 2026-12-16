// Cases for lib/auth-link.mjs: what /auth/confirm accepts from an emailed link.
// Written before auth-link.mjs.
// Run: node lib/auth-link.test.mjs
import { safeNext, readConfirm } from './auth-link.mjs'

let failed = 0
const show = v => JSON.stringify(v)
function eq(name, got, want) {
  if (show(got) !== show(want)) { failed++; console.log(`FAIL ${name}\n  got  ${show(got)}\n  want ${show(want)}`) }
}
function unsure(name, got) { console.log(`unsure  ${name} -> ${show(got)}`) }

const SITE = 'https://athenaeum-deipnon.com'
const link = q => readConfirm(`${SITE}/auth/confirm?${q}`)
const HASH = 'a3f9c0de11b2'

// ── safeNext: must pass (kept as given) ──
eq('next: the password page', safeNext('/account/password'), '/account/password')
eq('next: home', safeNext('/'), '/')
eq('next: a path with a query', safeNext('/books/123?x=1'), '/books/123?x=1')
eq('next: a path with a fragment', safeNext('/a#b'), '/a#b')
eq('next: an encoded accent', safeNext('/authors/%C3%A9'), '/authors/%C3%A9')

// ── safeNext: must fail (falls back to home) ──
eq('next: missing', safeNext(undefined), '/')
eq('next: null', safeNext(null), '/')
eq('next: empty', safeNext(''), '/')
eq('next: not a string', safeNext(123), '/')
eq('next: no leading slash', safeNext('account/password'), '/')
eq('next: another site', safeNext('https://evil.example/'), '/')
eq('next: protocol-relative', safeNext('//evil.example'), '/')
eq('next: backslash after the slash', safeNext('/\\evil.example'), '/')
eq('next: two backslashes', safeNext('\\\\evil.example'), '/')
eq('next: tab between the slashes (browsers drop it)', safeNext('/\t/evil.example'), '/')
eq('next: newline between the slashes', safeNext('/\n/evil.example'), '/')
eq('next: javascript: URL', safeNext('javascript:alert(1)'), '/')
eq('next: leading space', safeNext(' /account/password'), '/')
eq('next: too long', safeNext('/' + 'a'.repeat(600)), '/')
eq('near miss: three slashes', safeNext('///evil.example'), '/')

// ── readConfirm: must pass ──
eq('recovery token', link(`token_hash=${HASH}&type=recovery&next=/account/password`),
  { kind: 'otp', tokenHash: HASH, type: 'recovery', next: '/account/password' })
eq('recovery token, no next', link(`token_hash=${HASH}&type=recovery`),
  { kind: 'otp', tokenHash: HASH, type: 'recovery', next: '/' })
eq('PKCE code (same-device link)', link('code=0b5e-77aa&next=/account/password'),
  { kind: 'code', code: '0b5e-77aa', next: '/account/password' })
eq('recovery token, unsafe next falls back', link(`token_hash=${HASH}&type=recovery&next=//evil.example`),
  { kind: 'otp', tokenHash: HASH, type: 'recovery', next: '/' })

// ── readConfirm: must fail ──
eq('type signup refused', link(`token_hash=${HASH}&type=signup`).kind, 'bad')
eq('type email_change refused', link(`token_hash=${HASH}&type=email_change`).kind, 'bad')
eq('type magiclink refused', link(`token_hash=${HASH}&type=magiclink`).kind, 'bad')
eq('near miss: type RECOVERY in capitals', link(`token_hash=${HASH}&type=RECOVERY`).kind, 'bad')
eq('token without a type', link(`token_hash=${HASH}`).kind, 'bad')
eq('type without a token', link('type=recovery').kind, 'bad')
eq('empty token', link('token_hash=&type=recovery').kind, 'bad')
eq('token with a space', link('token_hash=ab%20cd&type=recovery').kind, 'bad')
eq('token with a slash', link('token_hash=ab%2Fcd&type=recovery').kind, 'bad')
eq('nothing at all', link('').kind, 'bad')
eq('not a URL', readConfirm('not a url').kind, 'bad')
eq('a bad link still carries a safe next', link('next=//evil.example').next, '/')

// ── unsure ──
unsure('both a token and a code', link(`token_hash=${HASH}&type=recovery&code=0b5e`))
unsure('percent-encoded CR LF in next', safeNext('/%0d%0aSet-Cookie:x=1'))
unsure('PKCE-style token prefix', link('token_hash=pkce_a3f9c0de&type=recovery').kind)

console.log(failed ? `${failed} failed` : 'all passed')
if (failed) process.exitCode = 1
