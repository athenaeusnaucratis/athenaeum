import { withRevalidate } from '@/lib/revalidate'
import { addBookToCollection, removeBookFromCollection } from '@/lib/books'

async function _POST(request, { params }) {
  const { id } = await params
  const { collection_id } = await request.json()
  const { error } = await addBookToCollection(id, collection_id)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}

async function _DELETE(request, { params }) {
  const { id } = await params
  const { collection_id } = await request.json()
  const { error } = await removeBookFromCollection(id, collection_id)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}

export const POST = withRevalidate(_POST)
export const DELETE = withRevalidate(_DELETE)
