import { withRevalidate } from '@/lib/revalidate'
import { supabaseAdmin } from '@/lib/supabase'
import { cleanName } from '@/lib/find-or-create.mjs'
import { errorResponse } from '@/lib/api-error.mjs'
import { readJson } from '@/lib/body.mjs'
import { readNumberFields } from '@/lib/fields.mjs'

async function _PATCH(request, { params }) {
  const { id } = await params
  const read = await readJson(request)
  if (read.error) return read.error
  const fields = read.body
  const nums = readNumberFields(fields, { founded_year: 'year', defunct_year: 'year' })
  if (nums.error) return Response.json({ error: nums.error }, { status: 400 })

  const asText = v => v !== undefined ? (v || null) : undefined
  const update = {
    name: cleanName(fields.name) || undefined,
    country: asText(fields.country),
    city: asText(fields.city),
    website: asText(fields.website),
    founded_year: nums.values.founded_year,
    defunct_year: nums.values.defunct_year,
    notes: asText(fields.notes),
  }
  Object.keys(update).forEach(k => update[k] === undefined && delete update[k])

  const { error } = await supabaseAdmin.from('publishers').update(update).eq('id', id)
  if (error) return errorResponse('/api/publishers/[id]', error)
  return Response.json({ ok: true })
}

async function _DELETE(request, { params }) {
  const { id } = await params
  // Refuse if any books still reference this publisher — safer than orphaning.
  // A failed count stops the delete: deleting would set those books' publisher to blank.
  const { count, error: countError } = await supabaseAdmin
    .from('books')
    .select('id', { count: 'exact', head: true })
    .eq('publisher_id', id)
  if (countError) return errorResponse('/api/publishers/[id]', countError)
  if ((count || 0) > 0) {
    return Response.json({ error: `Publisher still referenced by ${count} book(s).` }, { status: 409 })
  }
  const { error } = await supabaseAdmin.from('publishers').delete().eq('id', id)
  if (error) return errorResponse('/api/publishers/[id]', error)
  return Response.json({ ok: true })
}

export const PATCH = withRevalidate(_PATCH)
export const DELETE = withRevalidate(_DELETE)
