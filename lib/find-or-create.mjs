// Find a person or publisher by name, or create it. Replaces the
// .ilike(name).maybeSingle() lookups, which inserted a third row whenever two
// rows already shared the name (maybeSingle errors on two rows, the error was
// ignored) and read % _ * in a name as wildcards.
// Cases: lib/find-or-create.test.mjs, and lib/check-ilike.sql in Postgres.

// The form a name is saved and looked up in: trimmed, inner whitespace
// (including no-break spaces) collapsed to one space. Case is left alone.
// Accents are saved composed (NFC): a letter typed with a separate combining
// mark is stored as the single accented letter, so lookups match either way.
export function cleanName(raw) {
  if (raw === null || raw === undefined) return ''
  return String(raw).normalize('NFC').replace(/[\s ]+/g, ' ').trim()
}

// Pattern for .ilike() that matches the name itself, case-insensitively.
// % _ and backslash are escaped. The REST layer reads * as %, and an escaped
// * did not match in a live test, so * becomes the one-character wildcard _;
// sameName() then drops any row that is not the name.
export function ilikeExact(name) {
  return String(name).replace(/[\\%_]/g, c => '\\' + c).replace(/\*/g, '_')
}

// The final check on a returned row: same name after cleaning, ignoring case.
export function sameName(stored, wanted) {
  const a = cleanName(stored), b = cleanName(wanted)
  if (!a || !b) return false
  return a.localeCompare(b, undefined, { sensitivity: 'accent' }) === 0
}

// Returns { id, created, error }. Never inserts when the lookup itself failed.
// When several rows already share the name, the oldest is used.
//   client  a Supabase client with read and insert rights on `table`
//   column  'full_name' or 'name'
//   extra   further columns for a new row, e.g. { sort_name }
export async function findOrCreate(client, table, column, rawName, extra = {}) {
  const name = cleanName(rawName)
  if (!name) return { id: null, created: false, error: null }

  const { data: rows, error: findError } = await client
    .from(table)
    .select(`id, ${column}`)
    .ilike(column, ilikeExact(name))
    .order('created_at', { ascending: true })
    .limit(20)
  if (findError) return { id: null, created: false, error: findError }

  const match = (rows || []).find(r => sameName(r[column], name))
  if (match) return { id: match.id, created: false, error: null }

  const { data: created, error: insertError } = await client
    .from(table)
    .insert({ [column]: name, ...extra })
    .select('id')
    .single()
  if (insertError) return { id: null, created: false, error: insertError }
  return { id: created.id, created: true, error: null }
}
