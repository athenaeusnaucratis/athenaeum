import { withRevalidate } from '@/lib/revalidate'
import { supabaseAdmin } from '@/lib/supabase'
import { cleanName } from '@/lib/find-or-create.mjs'
import { fileAs } from '@/lib/author-sort.mjs'
import { errorResponse } from '@/lib/api-error.mjs'

async function _POST(request) {
  const fields = await request.json()
  const name = cleanName(fields.full_name)
  if (!name) return Response.json({ error: 'full_name required' }, { status: 400 })

  const { data, error } = await supabaseAdmin
    .from('chefs')
    .insert({
      full_name: name,
      sort_name: cleanName(fields.sort_name) || fileAs(name),
      bio: fields.bio || null,
      photo_url: fields.photo_url || null,
      nationality: fields.nationality || null,
      birth_year: fields.birth_year ? parseInt(fields.birth_year) : null,
      death_year: fields.death_year ? parseInt(fields.death_year) : null,
      restaurants: fields.restaurants || null,
      specialties: fields.specialties || null,
    })
    .select()
    .single()

  if (error) return errorResponse('/api/chefs', error)
  return Response.json(data, { status: 201 })
}

export const POST = withRevalidate(_POST)
