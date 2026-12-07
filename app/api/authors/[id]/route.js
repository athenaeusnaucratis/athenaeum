import { withRevalidate } from '@/lib/revalidate'
import { deleteAuthor, updateAuthor } from '@/lib/books'

async function _DELETE(request, { params }) {
  const { id } = await params
  const { error } = await deleteAuthor(id)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}

async function _PATCH(request, { params }) {
  const { id } = await params
  const fields = await request.json()
  const { error } = await updateAuthor(id, fields)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}

export const DELETE = withRevalidate(_DELETE)
export const PATCH = withRevalidate(_PATCH)
