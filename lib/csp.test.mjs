// Cases for lib/csp.mjs: the Content-Security-Policy header, built from the
// Supabase URL the build uses. Written before csp.mjs.
// Run: node lib/csp.test.mjs
import { supabaseHost, buildCsp } from './csp.mjs'

let failed = 0
const show = v => JSON.stringify(v)
function eq(name, got, want) {
  if (show(got) !== show(want)) { failed++; console.log(`FAIL ${name}\n  got  ${show(got)}\n  want ${show(want)}`) }
}
function unsure(name, got) { console.log(`unsure  ${name} -> ${show(got)}`) }
const directive = (csp, name) => csp.split('; ').find(d => d.startsWith(name + ' ')) ?? null

const PROD = 'https://lnfjcyextzjjzvotfsle.supabase.co'
const DEV = 'https://aucqdjmjaiakyljbsryu.supabase.co'

// ── must pass ──
eq('production host', supabaseHost(PROD), 'lnfjcyextzjjzvotfsle.supabase.co')
eq('dev host', supabaseHost(DEV), 'aucqdjmjaiakyljbsryu.supabase.co')
eq('trailing slash', supabaseHost(PROD + '/'), 'lnfjcyextzjjzvotfsle.supabase.co')
eq('production connect-src', directive(buildCsp(PROD), 'connect-src'),
  "connect-src 'self' https://lnfjcyextzjjzvotfsle.supabase.co wss://lnfjcyextzjjzvotfsle.supabase.co")
eq('dev build may reach the dev database', directive(buildCsp(DEV), 'connect-src'),
  "connect-src 'self' https://aucqdjmjaiakyljbsryu.supabase.co wss://aucqdjmjaiakyljbsryu.supabase.co")
eq('scripts: this site and inline only', directive(buildCsp(PROD), 'script-src'), "script-src 'self' 'unsafe-inline'")
eq('no plugins', directive(buildCsp(PROD), 'object-src'), "object-src 'none'")
eq('not framed', directive(buildCsp(PROD), 'frame-ancestors'), "frame-ancestors 'none'")
eq('forms post here only', directive(buildCsp(PROD), 'form-action'), "form-action 'self'")
eq('base stays here', directive(buildCsp(PROD), 'base-uri'), "base-uri 'self'")
eq('default is this site', directive(buildCsp(PROD), 'default-src'), "default-src 'self'")
eq('any https image (covers come from many hosts)', directive(buildCsp(PROD), 'img-src'), "img-src 'self' data: blob: https:")

// ── must fail (no host allowed) ──
eq('no URL: no Supabase host', supabaseHost(undefined), null)
eq('not a URL', supabaseHost('not a url'), null)
eq('http (not https) is refused', supabaseHost('http://lnfjcyextzjjzvotfsle.supabase.co'), null)
eq('a URL with a path keeps only the host', supabaseHost(PROD + '/rest/v1'), 'lnfjcyextzjjzvotfsle.supabase.co')
eq('a quote cannot break out of the header', supabaseHost("https://x.supabase.co'; script-src *"), null)
eq('no URL: connect-src is this site only', directive(buildCsp(undefined), 'connect-src'), "connect-src 'self'")
eq('script-src never allows any host', /\*|https:/.test(directive(buildCsp(PROD), 'script-src')), false)
eq('no unsafe-eval', buildCsp(PROD).includes('unsafe-eval'), false)

// ── unsure ──
unsure('localhost Supabase (supabase start)', supabaseHost('http://127.0.0.1:54321'))
unsure('custom domain', supabaseHost('https://db.example.com'))

console.log(failed ? `${failed} failed` : 'all passed')
if (failed) process.exitCode = 1
