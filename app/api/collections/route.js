import { withRevalidate } from '@/lib/revalidate'
import { getAllCollections, createCollection } from '@/lib/books'
import { errorResponse } from '@/lib/api-error.mjs'
import { readJson } from '@/lib/body.mjs'

export async function GET() {
  const { data, error } = await getAllCollections()
  if (error) return errorResponse('/api/collections', error)
  return Response.json(data)
}

async function _POST(request) {
  const read = await readJson(request)
  if (read.error) return read.error
  const { name, description } = read.body
  if (!name) return Response.json({ error: 'Name required' }, { status: 400 })
  const { data, error } = await createCollection(name, description)
  if (error) return errorResponse('/api/collections', error)
  return Response.json(data, { status: 201 })
}

export const POST = withRevalidate(_POST)
