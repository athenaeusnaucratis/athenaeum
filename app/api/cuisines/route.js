import { withRevalidate } from '@/lib/revalidate'
import { createCuisine, getAllCuisines } from '@/lib/books'
import { errorResponse } from '@/lib/api-error.mjs'
import { readJson } from '@/lib/body.mjs'

export async function GET() {
  const { data, error } = await getAllCuisines()
  if (error) return errorResponse('/api/cuisines', error)
  return Response.json(data)
}

async function _POST(request) {
  const read = await readJson(request)
  if (read.error) return read.error
  const { name } = read.body
  if (!name?.trim()) return Response.json({ error: 'Name required' }, { status: 400 })
  const { data, error } = await createCuisine(name.trim())
  if (error) return errorResponse('/api/cuisines', error)
  return Response.json(data, { status: 201 })
}

export const POST = withRevalidate(_POST)
