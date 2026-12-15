import { withRevalidate } from '@/lib/revalidate'
import { addBookCuisine, removeBookCuisine } from '@/lib/books'
import { errorResponse } from '@/lib/api-error.mjs'
import { readJson } from '@/lib/body.mjs'

async function _POST(request, { params }) {
  const { id } = await params
  const read = await readJson(request)
  if (read.error) return read.error
  const { cuisine_id } = read.body
  const { error } = await addBookCuisine(id, cuisine_id)
  if (error) return errorResponse('/api/books/[id]/cuisines', error)
  return Response.json({ ok: true })
}

async function _DELETE(request, { params }) {
  const { id } = await params
  const read = await readJson(request)
  if (read.error) return read.error
  const { cuisine_id } = read.body
  const { error } = await removeBookCuisine(id, cuisine_id)
  if (error) return errorResponse('/api/books/[id]/cuisines', error)
  return Response.json({ ok: true })
}

export const POST = withRevalidate(_POST)
export const DELETE = withRevalidate(_DELETE)
