import { withRevalidate } from '@/lib/revalidate'
import { getAllCollections, createCollection } from '@/lib/books'

export async function GET() {
  const { data, error } = await getAllCollections()
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data)
}

async function _POST(request) {
  const { name, description } = await request.json()
  if (!name) return Response.json({ error: 'Name required' }, { status: 400 })
  const { data, error } = await createCollection(name, description)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data, { status: 201 })
}

export const POST = withRevalidate(_POST)
