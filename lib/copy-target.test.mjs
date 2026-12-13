// Cases for lib/copy-target.mjs: may scripts/copy-to-dev.mjs write to this
// Supabase project? Only a project on the dev allow-list, never the source.
// Run: node lib/copy-target.test.mjs
import { checkCopy, DEV_REFS } from './copy-target.mjs'

let failed = 0
const show = v => JSON.stringify(v)
function eq(name, got, want) {
  if (show(got) !== show(want)) { failed++; console.log(`FAIL ${name}\n  got  ${show(got)}\n  want ${show(want)}`) }
}
function unsure(name, got) { console.log(`unsure  ${name} -> ${show(got)}`) }
const ok = r => r.ok

const PROD = 'https://lnfjcyextzjjzvotfsle.supabase.co'
const DEV = 'https://aucqdjmjaiakyljbsryu.supabase.co'

eq('the dev project is on the list', DEV_REFS.includes('aucqdjmjaiakyljbsryu'), true)
eq('production is not on the list', DEV_REFS.includes('lnfjcyextzjjzvotfsle'), false)

// ── must pass ──
eq('production to dev', ok(checkCopy({ fromUrl: PROD, toUrl: DEV })), true)
eq('dev URL with a trailing slash', ok(checkCopy({ fromUrl: PROD, toUrl: DEV + '/' })), true)
eq('dev host in capitals (hosts ignore case)', ok(checkCopy({ fromUrl: PROD, toUrl: DEV.toUpperCase().replace('HTTPS', 'https') })), true)
eq('spaces around the dev URL', ok(checkCopy({ fromUrl: PROD, toUrl: `  ${DEV}  ` })), true)

// ── must fail ──
eq('target is production', ok(checkCopy({ fromUrl: DEV, toUrl: PROD })), false)
eq('target is production, trailing slash', ok(checkCopy({ fromUrl: DEV, toUrl: PROD + '/' })), false)
eq('target is an unknown project', ok(checkCopy({ fromUrl: PROD, toUrl: 'https://abcdefghijklmnopqrst.supabase.co' })), false)
eq('target equals source (dev to dev)', ok(checkCopy({ fromUrl: DEV, toUrl: DEV })), false)
eq('target equals source after normalising', ok(checkCopy({ fromUrl: DEV + '/', toUrl: DEV.toUpperCase().replace('HTTPS', 'https') })), false)
eq('no target', ok(checkCopy({ fromUrl: PROD, toUrl: undefined })), false)
eq('empty target', ok(checkCopy({ fromUrl: PROD, toUrl: '' })), false)
eq('no source', ok(checkCopy({ fromUrl: undefined, toUrl: DEV })), false)
eq('target is not a URL', ok(checkCopy({ fromUrl: PROD, toUrl: 'aucqdjmjaiakyljbsryu' })), false)
eq('near miss: plain http', ok(checkCopy({ fromUrl: PROD, toUrl: DEV.replace('https', 'http') })), false)
eq('near miss: dev ref with an extra letter in front', ok(checkCopy({ fromUrl: PROD, toUrl: 'https://xaucqdjmjaiakyljbsryu.supabase.co' })), false)
eq('near miss: dev host as a prefix of another domain', ok(checkCopy({ fromUrl: PROD, toUrl: DEV + '.evil.example' })), false)
eq('near miss: dev host in the path of another site', ok(checkCopy({ fromUrl: PROD, toUrl: 'https://evil.example/aucqdjmjaiakyljbsryu.supabase.co' })), false)
eq('near miss: dev host as user info before another host', ok(checkCopy({ fromUrl: PROD, toUrl: DEV + '@evil.example' })), false)
eq('near miss: dev ref on another domain', ok(checkCopy({ fromUrl: PROD, toUrl: 'https://aucqdjmjaiakyljbsryu.supabase.evil.example' })), false)
eq('near miss: dev ref with a port', ok(checkCopy({ fromUrl: PROD, toUrl: DEV + ':8443' })), false)
eq('refusal names the reason', checkCopy({ fromUrl: DEV, toUrl: PROD }).reason, 'lnfjcyextzjjzvotfsle is not a dev project (allowed: aucqdjmjaiakyljbsryu)')

// ── unsure ──
unsure('dev URL with a path', checkCopy({ fromUrl: PROD, toUrl: DEV + '/rest/v1' }))
unsure('source is not production (dev copy from another dev)', checkCopy({ fromUrl: 'https://abcdefghijklmnopqrst.supabase.co', toUrl: DEV }))

console.log(failed ? `${failed} failed` : 'all passed')
if (failed) process.exitCode = 1
