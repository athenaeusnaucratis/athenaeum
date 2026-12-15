import { withRevalidate } from '@/lib/revalidate'
import { addBookClass, removeBookClass, setPrimaryClass } from '@/lib/books'
import { errorResponse } from '@/lib/api-error.mjs'
import { readJson } from '@/lib/body.mjs'

async function _POST(request, { params }) {
  const { id } = await params
  const read = await readJson(request)
  if (read.error) return read.error
  const { class_id, is_primary = false } = read.body
  const { error } = await addBookClass(id, class_id, !!is_primary)
  if (error) return errorResponse('/api/books/[id]/classes', error)
  return Response.json({ ok: true })
}

async function _DELETE(request, { params }) {
  const { id } = await params
  const read = await readJson(request)
  if (read.error) return read.error
  const { class_id } = read.body
  const { error } = await removeBookClass(id, class_id)
  if (error) return errorResponse('/api/books/[id]/classes', error)
  return Response.json({ ok: true })
}

async function _PATCH(request, { params }) {
  const { id } = await params
  const read = await readJson(request)
  if (read.error) return read.error
  const { class_id } = read.body
  const { error } = await setPrimaryClass(id, class_id)
  if (error) return errorResponse('/api/books/[id]/classes', error)
  return Response.json({ ok: true })
}

export const POST = withRevalidate(_POST)
export const DELETE = withRevalidate(_DELETE)
export const PATCH = withRevalidate(_PATCH)
