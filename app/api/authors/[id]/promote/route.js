import { withRevalidate } from '@/lib/revalidate'
import { supabase, supabaseAdmin } from '@/lib/supabase'
import { findOrCreate, cleanName } from '@/lib/find-or-create.mjs'
import { fileAs } from '@/lib/author-sort.mjs'
import { errorResponse } from '@/lib/api-error.mjs'
import { readJson } from '@/lib/body.mjs'

async function _POST(request, { params }) {
  const { id } = await params
  const read = await readJson(request)
  if (read.error) return read.error
  const { target } = read.body

  if (target !== 'chef') {
    return Response.json({ error: 'target must be "chef"' }, { status: 400 })
  }

  const { data: author } = await supabase
    .from('authors')
    .select('id, full_name, sort_name, bio, photo_url, nationality, birth_year, notes')
    .eq('id', id)
    .maybeSingle()

  if (!author) return Response.json({ error: 'Author not found' }, { status: 404 })

  // Find or create the chef. A failed lookup stops here rather than creating
  // a second chef with the same name.
  const found = await findOrCreate(supabaseAdmin, 'chefs', 'full_name', author.full_name, {
    sort_name: author.sort_name || fileAs(author.full_name),
    bio: author.bio,
    photo_url: author.photo_url,
    nationality: author.nationality,
    birth_year: author.birth_year,
    notes: author.notes,
  })
  if (found.error) return errorResponse('/api/authors/[id]/promote', found.error)
  const chefId = found.id
  const existed = !found.created

  // Mirror the author's books into book_chefs so the chef page shows them too
  const { data: authorBooks } = await supabaseAdmin
    .from('book_authors')
    .select('book_id, author_order')
    .eq('author_id', id)

  let linkedBooks = 0
  if (authorBooks?.length) {
    // Check which of these books are already linked to this chef, to avoid dupes
    const bookIds = authorBooks.map(b => b.book_id)
    const { data: existingLinks } = await supabaseAdmin
      .from('book_chefs')
      .select('book_id')
      .eq('chef_id', chefId)
      .in('book_id', bookIds)

    const alreadyLinked = new Set((existingLinks || []).map(l => l.book_id))
    const toInsert = authorBooks
      .filter(b => !alreadyLinked.has(b.book_id))
      .map(b => ({
        book_id: b.book_id,
        chef_id: chefId,
        chef_order: b.author_order ?? 1,
      }))

    if (toInsert.length) {
      const { error: linkError } = await supabaseAdmin.from('book_chefs').insert(toInsert)
      if (!linkError) linkedBooks = toInsert.length
    }
  }

  return Response.json({ id: chefId, existed, linkedBooks })
}

export const POST = withRevalidate(_POST)
