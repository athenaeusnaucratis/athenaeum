// Make one of a book's classes its primary class. Cases: lib/primary-class.test.mjs
// A unique index (idx_book_classes_one_primary) allows one primary per book, so the current
// primary is cleared before the new one is set. These are two writes, not one step: a failed
// set puts the old primary back. (One step would need a database function: a migration.)
// Returns { error } like the supabase calls; error.code 'P0002' means "not linked" (404).
const notLinked = () => ({ code: 'P0002', message: 'That class is not linked to this book' })

export async function setPrimary(client, bookId, classId) {
  if (!bookId || !classId) return { error: { code: '22023', message: 'book and class are required' } }

  const { data: links, error: readError } = await client
    .from('book_classes').select('class_id, is_primary').eq('book_id', bookId)
  if (readError) return { error: readError }
  if (!(links ?? []).some(l => l.class_id === classId)) return { error: notLinked() }
  const old = (links ?? []).find(l => l.is_primary)?.class_id ?? null
  if (old === classId) return { error: null }

  if (old) {
    const { error } = await client
      .from('book_classes').update({ is_primary: false }).eq('book_id', bookId).eq('class_id', old)
    if (error) return { error }
  }

  const { data: set, error: setError } = await client
    .from('book_classes').update({ is_primary: true }).eq('book_id', bookId).eq('class_id', classId).select('class_id')
  const failed = setError ?? (set?.length ? null : notLinked())
  if (!failed) return { error: null }

  if (old) {
    const { error: backError } = await client
      .from('book_classes').update({ is_primary: true }).eq('book_id', bookId).eq('class_id', old)
    if (backError) console.error('[primary-class] could not put back the old primary', bookId, old, backError.message)
  }
  return { error: failed }
}
