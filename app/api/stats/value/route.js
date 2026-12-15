import { getSession } from '@/lib/supabase-server'
import { isOwner } from '@/lib/owner.mjs'
import { getTotalValue } from '@/lib/books'
import { errorResponse } from '@/lib/api-error.mjs'

// The collection's total value, for the owner's home page only. proxy.js also
// refuses this path to anyone but the owner (lib/write-gate.mjs
// OWNER_ONLY_READ_PATHS); the route checks again so it does not depend on the
// proxy matcher alone.
export const dynamic = 'force-dynamic'

export async function GET() {
  const user = await getSession()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isOwner(user)) return Response.json({ error: 'Forbidden' }, { status: 403 })

  const { totalValue, error } = await getTotalValue()
  if (error) return errorResponse('/api/stats/value', error)
  return Response.json({ totalValue }, { headers: { 'Cache-Control': 'private, no-store' } })
}
