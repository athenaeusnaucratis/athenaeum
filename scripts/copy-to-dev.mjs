// Copy the catalogue from one Supabase project into the dev project.
//
//   node scripts/copy-to-dev.mjs --from <env file> --to <env file> [--replace] [--dry-run]
//
// Each env file must hold NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
// The target must be on the dev allow-list in lib/copy-target.mjs, so this
// can never write to production. Prints table names and row counts only.
//
// --replace  empties the dev tables first (needed when dev already has rows)
// --dry-run  reads the source and checks the target, writes nothing
//
// Not copied: sign-in accounts (auth.users) and photo files. Copied photo rows
// keep their production URLs, which still display; dev should have no
// Cloudinary keys, so deleting a photo in dev never touches a production file.
import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { createClient } from '@supabase/supabase-js'
import { checkCopy } from '../lib/copy-target.mjs'

// Parents before children (foreign keys). Emptying runs in reverse.
const TABLES = [
  ['publishers', ['id']],
  ['publisher_redirects', ['old_id']],
  ['authors', ['id']],
  ['chefs', ['id']],
  ['classes', ['id']],
  ['cuisines', ['id']],
  ['collections', ['id']],
  ['books', ['id']],
  ['book_authors', ['book_id', 'author_id']],
  ['book_chefs', ['id']],
  ['book_classes', ['book_id', 'class_id']],
  ['book_cuisines', ['book_id', 'cuisine_id']],
  ['book_collections', ['book_id', 'collection_id']],
  ['book_images', ['id']],
  ['value_history', ['id']],
  ['book_source_prices', ['book_id', 'source']],
]
const PAGE = 1000
const BATCH = 500

const args = process.argv.slice(2)
const flag = name => args.includes(name)
const option = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined }

function readEnv(path) {
  if (!path) throw new Error('missing --from or --to')
  const env = parseEnv(readFileSync(path, 'utf8'))
  for (const k of ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']) {
    if (!env[k]) throw new Error(`${path} has no ${k}`)
  }
  return env
}

const client = env => createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})

async function readAll(db, table, pk) {
  const rows = []
  for (let from = 0; ; from += PAGE) {
    let q = db.from(table).select('*')
    for (const col of pk) q = q.order(col)
    const { data, error } = await q.range(from, from + PAGE - 1)
    if (error) throw new Error(`read ${table}: ${error.message}`)
    rows.push(...data)
    if (data.length < PAGE) return rows
  }
}

// classes.parent_id points at classes: put each parent before its children.
function parentsFirst(rows) {
  const done = new Set(), out = []
  let left = rows
  while (left.length) {
    const ready = left.filter(r => !r.parent_id || done.has(r.parent_id))
    if (!ready.length) throw new Error('classes: a parent_id points at a missing class')
    for (const r of ready) { out.push(r); done.add(r.id) }
    left = left.filter(r => !done.has(r.id))
  }
  return out
}

async function count(db, table) {
  const { count: n, error } = await db.from(table).select('*', { count: 'exact', head: true })
  if (error) throw new Error(`count ${table}: ${error.message}`)
  return n
}

async function main() {
  const fromEnv = readEnv(option('--from'))
  const toEnv = readEnv(option('--to'))
  const check = checkCopy({ fromUrl: fromEnv.NEXT_PUBLIC_SUPABASE_URL, toUrl: toEnv.NEXT_PUBLIC_SUPABASE_URL })
  if (!check.ok) throw new Error(`refusing to copy: ${check.reason}`)
  console.log(`copy ${check.from} -> ${check.to}${flag('--dry-run') ? ' (dry run)' : ''}`)

  const src = client(fromEnv), dst = client(toEnv)

  const existing = []
  for (const [t] of TABLES) { const n = await count(dst, t); if (n) existing.push(`${t} ${n}`) }
  if (existing.length && !flag('--replace')) throw new Error(`dev already has rows (${existing.join(', ')}); rerun with --replace`)

  const data = {}
  for (const [t, pk] of TABLES) data[t] = await readAll(src, t, pk)
  data.classes = parentsFirst(data.classes)
  if (flag('--dry-run')) { for (const [t] of TABLES) console.log(`  ${t}: ${data[t].length} rows read`); return }

  if (existing.length) {
    for (const [t, pk] of [...TABLES].reverse()) {
      // classes refer to classes: clear the links before deleting the rows.
      if (t === 'classes') {
        const { error } = await dst.from(t).update({ parent_id: null }).not('id', 'is', null)
        if (error) throw new Error(`empty ${t}: ${error.message}`)
      }
      const { error } = await dst.from(t).delete().not(pk[0], 'is', null)
      if (error) throw new Error(`empty ${t}: ${error.message}`)
    }
    console.log('  dev tables emptied')
  }

  for (const [t] of TABLES) {
    const rows = data[t]
    for (let i = 0; i < rows.length; i += BATCH) {
      const { error } = await dst.from(t).insert(rows.slice(i, i + BATCH))
      if (error) throw new Error(`write ${t} (rows ${i}-${i + BATCH}): ${error.message}`)
    }
    const n = await count(dst, t)
    console.log(`  ${t}: ${rows.length} read, ${n} in dev${n === rows.length ? '' : '  <-- MISMATCH'}`)
    if (n !== rows.length) process.exitCode = 1
  }
}

main().catch(e => { console.error(e.message); process.exitCode = 1 })
