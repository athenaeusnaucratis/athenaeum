import { withRevalidate } from '@/lib/revalidate'
import { addBookClass, removeBookClass, setPrimaryClass } from '@/lib/books'
import { errorResponse } from '@/lib/api-error.mjs'

async function _POST(request, { params }) {
  const { id } = await params
  const { class_id, is_primary = false } = await request.json()
  const { error } = await addBookClass(id, class_id, !!is_primary)
  if (error) return errorResponse('/api/books/[id]/classes', error)
  return Response.json({ ok: true })
}

async function _DELETE(request, { params }) {
  const { id } = await params
  const { class_id } = await request.json()
  const { error } = await removeBookClass(id, class_id)
  if (error) return errorResponse('/api/books/[id]/classes', error)
  return Response.json({ ok: true })
}

async function _PATCH(request, { params }) {
  const { id } = await params
  const { class_id } = await request.json()
  const { error } = await setPrimaryClass(id, class_id)
  if (error) return errorResponse('/api/books/[id]/classes', error)
  return Response.json({ ok: true })
}

export const POST = withRevalidate(_POST)
export const DELETE = withRevalidate(_DELETE)
export const PATCH = withRevalidate(_PATCH)
