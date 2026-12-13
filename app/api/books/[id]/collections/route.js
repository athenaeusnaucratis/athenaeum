import { withRevalidate } from '@/lib/revalidate'
import { addBookToCollection, removeBookFromCollection } from '@/lib/books'
import { errorResponse } from '@/lib/api-error.mjs'

async function _POST(request, { params }) {
  const { id } = await params
  const { collection_id } = await request.json()
  const { error } = await addBookToCollection(id, collection_id)
  if (error) return errorResponse('/api/books/[id]/collections', error)
  return Response.json({ ok: true })
}

async function _DELETE(request, { params }) {
  const { id } = await params
  const { collection_id } = await request.json()
  const { error } = await removeBookFromCollection(id, collection_id)
  if (error) return errorResponse('/api/books/[id]/collections', error)
  return Response.json({ ok: true })
}

export const POST = withRevalidate(_POST)
export const DELETE = withRevalidate(_DELETE)
