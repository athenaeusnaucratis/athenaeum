import { withRevalidate } from '@/lib/revalidate'
import { updateReadStatus } from '@/lib/books'
import { errorResponse } from '@/lib/api-error.mjs'

async function _PATCH(request, { params }) {
  const { id } = await params
  const { status } = await request.json()
  const valid = ['unread', 'reading', 'read', 'reference']
  if (!valid.includes(status)) return Response.json({ error: 'Invalid status' }, { status: 400 })
  const { error } = await updateReadStatus(id, status)
  if (error) return errorResponse('/api/books/[id]/read-status', error)
  return Response.json({ ok: true })
}

export const PATCH = withRevalidate(_PATCH)
