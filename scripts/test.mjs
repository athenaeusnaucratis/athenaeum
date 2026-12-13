// npm test: run every lib/*.test.mjs, print each one's full output, and exit 1 if any fails.
// Each test file is a plain script that exits non-zero when a case fails.
import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const lib = join(dirname(fileURLToPath(import.meta.url)), '..', 'lib')
const files = readdirSync(lib).filter(f => f.endsWith('.test.mjs')).sort()
const failed = []

for (const f of files) {
  console.log(`\n── ${f}`)
  const r = spawnSync(process.execPath, [join(lib, f)], { stdio: 'inherit' })
  if (r.status !== 0) failed.push(`${f} (exit ${r.status ?? r.signal})`)
}

console.log(`\n${files.length - failed.length} of ${files.length} test files passed`)
if (failed.length) {
  console.log('Failed:\n  ' + failed.join('\n  '))
  process.exit(1)
}
if (files.length === 0) {
  console.log('No test files found')
  process.exit(1)
}
