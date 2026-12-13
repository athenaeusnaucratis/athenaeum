import { getAllClasses } from '@/lib/books'
import { errorResponse } from '@/lib/api-error.mjs'

export async function GET() {
  const { data, error } = await getAllClasses()
  if (error) return errorResponse('/api/classes', error)
  return Response.json(data)
}
