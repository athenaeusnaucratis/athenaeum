import { withRevalidate } from '@/lib/revalidate'
import { deleteAuthor, updateAuthor } from '@/lib/books'
import { errorResponse } from '@/lib/api-error.mjs'
import { readJson } from '@/lib/body.mjs'
import { readNumberFields } from '@/lib/fields.mjs'

async function _DELETE(request, { params }) {
  const { id } = await params
  const { error } = await deleteAuthor(id)
  if (error) return errorResponse('/api/authors/[id]', error)
  return Response.json({ ok: true })
}

async function _PATCH(request, { params }) {
  const { id } = await params
  const read = await readJson(request)
  if (read.error) return read.error
  const fields = read.body
  const nums = readNumberFields(fields, { birth_year: 'year' })
  if (nums.error) return Response.json({ error: nums.error }, { status: 400 })
  Object.assign(fields, nums.values)
  const { error } = await updateAuthor(id, fields)
  if (error) return errorResponse('/api/authors/[id]', error)
  return Response.json({ ok: true })
}

export const DELETE = withRevalidate(_DELETE)
export const PATCH = withRevalidate(_PATCH)
