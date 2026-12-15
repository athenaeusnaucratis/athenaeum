import { withRevalidate } from '@/lib/revalidate'
import { supabaseAdmin } from '@/lib/supabase'
import { cleanName } from '@/lib/find-or-create.mjs'
import { errorResponse } from '@/lib/api-error.mjs'

async function _PATCH(request, { params }) {
  const { id } = await params
  const fields = await request.json()

  const asText = v => v !== undefined ? (v || null) : undefined
  const asInt = v => v !== undefined ? (v ? parseInt(v) : null) : undefined
  const update = {
    name: cleanName(fields.name) || undefined,
    country: asText(fields.country),
    city: asText(fields.city),
    website: asText(fields.website),
    founded_year: asInt(fields.founded_year),
    defunct_year: asInt(fields.defunct_year),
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
