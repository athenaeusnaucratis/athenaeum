import { withRevalidate } from '@/lib/revalidate'
import { supabaseAdmin } from '@/lib/supabase'
import { errorResponse } from '@/lib/api-error.mjs'
import { readJson } from '@/lib/body.mjs'

// Merge author remove_id into keep_id in one database transaction
// (merge_authors in db/migrations/20261212130000_book_link_functions.sql):
// every book link moves to keep_id, keeping its role and place, or is dropped
// where the book already has keep_id; then remove_id is deleted. If any step
// fails, nothing changes. Error codes map to statuses in lib/api-error.mjs.

async function _POST(request) {
  const read = await readJson(request)
  if (read.error) return read.error
  const { keep_id, remove_id } = read.body
  if (!keep_id || !remove_id) return Response.json({ error: 'keep_id and remove_id required' }, { status: 400 })
  if (keep_id === remove_id) return Response.json({ error: 'keep_id and remove_id are the same author' }, { status: 400 })

  const { data, error } = await supabaseAdmin.rpc('merge_authors', { p_keep_id: keep_id, p_remove_id: remove_id })
  if (error) return errorResponse('/api/authors/merge', error)

  return Response.json({ ok: true, moved: data.moved, dropped: data.dropped })
}

export const POST = withRevalidate(_POST)
