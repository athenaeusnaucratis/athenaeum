import { supabaseAdmin } from '@/lib/supabase'
import { ownerAccess, ownerRefusal } from '@/lib/supabase-server'
import { errorResponse } from '@/lib/api-error.mjs'

// The book's private fields, for the owner only. proxy.js lets every GET
// to /api/ through without a session check, so this route checks for itself.
// The public book page no longer carries these fields; the owner's controls
// load them from here after the page arrives.
export const dynamic = 'force-dynamic'

export async function GET(request, { params }) {
  const refused = await ownerAccess()
  if (refused !== null) return ownerRefusal(refused)

  const { id } = await params
  const { data, error } = await supabaseAdmin
    .from('books')
    .select('location, read_status')
    .eq('id', id)
    .maybeSingle()

  if (error) return errorResponse('/api/books/[id]/private', error)
  if (!data) return Response.json({ error: 'Not found' }, { status: 404 })
  return Response.json(data, { headers: { 'Cache-Control': 'private, no-store' } })
}
