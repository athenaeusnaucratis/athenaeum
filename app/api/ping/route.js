import { supabase } from '@/lib/supabase'
import { errorResponse } from '@/lib/api-error.mjs'

export const dynamic = 'force-dynamic'

export async function GET() {
  // Minimal query keeps Supabase active and verifies DB connectivity
  const { count, error } = await supabase
    .from('books')
    .select('id', { count: 'exact', head: true }) // not '*': the public key may read only listed columns of books

  if (error) {
    return errorResponse('/api/ping', error, { status: 503 })
  }

  return Response.json({
    ok: true,
    books: count,
    timestamp: new Date().toISOString(),
  })
}
