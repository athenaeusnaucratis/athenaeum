import { withRevalidate } from '@/lib/revalidate'
import { supabaseAdmin } from '@/lib/supabase'
import { cleanName } from '@/lib/find-or-create.mjs'
import { errorResponse } from '@/lib/api-error.mjs'
import { readJson } from '@/lib/body.mjs'
import { readNumberFields } from '@/lib/fields.mjs'

async function _DELETE(request, { params }) {
  const { id } = await params
  const { error: unlinkError } = await supabaseAdmin.from('book_chefs').delete().eq('chef_id', id)
  if (unlinkError) return errorResponse('/api/chefs/[id]', unlinkError)
  const { error } = await supabaseAdmin.from('chefs').delete().eq('id', id)
  if (error) return errorResponse('/api/chefs/[id]', error)
  return Response.json({ ok: true })
}

async function _PATCH(request, { params }) {
  const { id } = await params
  const read = await readJson(request)
  if (read.error) return read.error
  const fields = read.body
  const nums = readNumberFields(fields, { birth_year: 'year', death_year: 'year' })
  if (nums.error) return Response.json({ error: nums.error }, { status: 400 })
  const update = {
    full_name: cleanName(fields.full_name) || undefined, // never blank
    sort_name: fields.sort_name !== undefined ? (cleanName(fields.sort_name) || null) : undefined,
    bio: fields.bio !== undefined ? (fields.bio || null) : undefined,
    photo_url: fields.photo_url !== undefined ? (fields.photo_url || null) : undefined,
    nationality: fields.nationality !== undefined ? (fields.nationality || null) : undefined,
    birth_year: nums.values.birth_year,
    death_year: nums.values.death_year,
    restaurants: fields.restaurants !== undefined ? (fields.restaurants || null) : undefined,
    specialties: fields.specialties !== undefined ? (fields.specialties || null) : undefined,
    notes: fields.notes !== undefined ? (fields.notes || null) : undefined,
  }
  Object.keys(update).forEach(k => update[k] === undefined && delete update[k])
  const { error } = await supabaseAdmin.from('chefs').update(update).eq('id', id)
  if (error) return errorResponse('/api/chefs/[id]', error)
  return Response.json({ ok: true })
}

export const DELETE = withRevalidate(_DELETE)
export const PATCH = withRevalidate(_PATCH)
