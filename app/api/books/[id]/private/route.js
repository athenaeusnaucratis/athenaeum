import { supabaseAdmin } from '@/lib/supabase'
import { getSession } from '@/lib/supabase-server'
import { isOwner } from '@/lib/owner.mjs'
import { errorResponse } from '@/lib/api-error.mjs'

// The book's private fields, for the owner only. middleware.js lets every GET
// to /api/ through without a session check, so this route checks for itself.
// The public book page no longer carries these fields; the owner's controls
// load them from here after the page arrives.
export const dynamic = 'force-dynamic'

export async function GET(request, { params }) {
  const user = await getSession()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isOwner(user)) return Response.json({ error: 'Forbidden' }, { status: 403 })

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
