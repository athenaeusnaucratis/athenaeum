import { withRevalidate } from '@/lib/revalidate'
import { addBookCuisine, removeBookCuisine } from '@/lib/books'

async function _POST(request, { params }) {
  const { id } = await params
  const { cuisine_id } = await request.json()
  const { error } = await addBookCuisine(id, cuisine_id)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}

async function _DELETE(request, { params }) {
  const { id } = await params
  const { cuisine_id } = await request.json()
  const { error } = await removeBookCuisine(id, cuisine_id)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}

export const POST = withRevalidate(_POST)
export const DELETE = withRevalidate(_DELETE)
