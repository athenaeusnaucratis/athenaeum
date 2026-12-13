import { withRevalidate } from '@/lib/revalidate'
import { supabaseAdmin } from '@/lib/supabase'

// Merge author remove_id into keep_id: every book link moves to keep_id
// (or is dropped where the book already has keep_id), then remove_id is
// deleted. Any failed step stops the merge before the delete, because
// deleting the author also deletes its remaining book links (on delete
// cascade) and a book would lose that author.
async function _POST(request) {
  const { keep_id, remove_id } = await request.json()
  if (!keep_id || !remove_id) return Response.json({ error: 'keep_id and remove_id required' }, { status: 400 })
  if (keep_id === remove_id) return Response.json({ error: 'keep_id and remove_id are the same author' }, { status: 400 })

  const { data: keep, error: keepError } = await supabaseAdmin
    .from('authors').select('id').eq('id', keep_id).maybeSingle()
  if (keepError) return Response.json({ error: keepError.message }, { status: 500 })
  if (!keep) return Response.json({ error: 'Author to keep not found' }, { status: 404 })

  const { data: links, error: linksError } = await supabaseAdmin
    .from('book_authors')
    .select('book_id')
    .eq('author_id', remove_id)
  if (linksError) return Response.json({ error: linksError.message }, { status: 500 })

  let moved = 0, dropped = 0
  for (const link of links ?? []) {
    // Is the kept author already on this book? book_authors has no id
    // column: its key is (book_id, author_id), so select book_id.
    const { data: existing, error: existingError } = await supabaseAdmin
      .from('book_authors')
      .select('book_id')
      .eq('book_id', link.book_id)
      .eq('author_id', keep_id)
      .maybeSingle()
    if (existingError) return Response.json({ error: existingError.message, moved, dropped }, { status: 500 })

    const step = existing
      ? supabaseAdmin.from('book_authors').delete().eq('book_id', link.book_id).eq('author_id', remove_id)
      : supabaseAdmin.from('book_authors').update({ author_id: keep_id }).eq('book_id', link.book_id).eq('author_id', remove_id)
    const { error: stepError } = await step
    if (stepError) return Response.json({ error: stepError.message, moved, dropped }, { status: 500 })
    existing ? dropped++ : moved++
  }

  const { error: deleteError } = await supabaseAdmin.from('authors').delete().eq('id', remove_id)
  if (deleteError) return Response.json({ error: deleteError.message, moved, dropped }, { status: 500 })

  return Response.json({ ok: true, moved, dropped })
}

export const POST = withRevalidate(_POST)
