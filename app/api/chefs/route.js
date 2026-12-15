import { withRevalidate } from '@/lib/revalidate'
import { supabaseAdmin } from '@/lib/supabase'
import { cleanName } from '@/lib/find-or-create.mjs'
import { fileAs } from '@/lib/author-sort.mjs'
import { errorResponse } from '@/lib/api-error.mjs'
import { readJson } from '@/lib/body.mjs'
import { readNumberFields } from '@/lib/fields.mjs'

async function _POST(request) {
  const read = await readJson(request)
  if (read.error) return read.error
  const fields = read.body
  const name = cleanName(fields.full_name)
  if (!name) return Response.json({ error: 'full_name required' }, { status: 400 })
  const nums = readNumberFields(fields, { birth_year: 'year', death_year: 'year' })
  if (nums.error) return Response.json({ error: nums.error }, { status: 400 })

  const { data, error } = await supabaseAdmin
    .from('chefs')
    .insert({
      full_name: name,
      sort_name: cleanName(fields.sort_name) || fileAs(name),
      bio: fields.bio || null,
      photo_url: fields.photo_url || null,
      nationality: fields.nationality || null,
      birth_year: nums.values.birth_year ?? null,
      death_year: nums.values.death_year ?? null,
      restaurants: fields.restaurants || null,
      specialties: fields.specialties || null,
    })
    .select()
    .single()

  if (error) return errorResponse('/api/chefs', error)
  return Response.json(data, { status: 201 })
}

export const POST = withRevalidate(_POST)
