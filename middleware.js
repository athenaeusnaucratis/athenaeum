import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import { isOwner } from '@/lib/owner.mjs'

// Routes that anyone can write to (none right now). Add paths here to exempt them.
const PUBLIC_WRITE_PATHS = []

// No cron exemption: the only scheduled job (vercel.json) calls GET /api/ping,
// and GET requests return above before any write check.

export async function middleware(request) {
  // API reads need no session check. Skip the Supabase round-trip for them.
  const isApi = request.nextUrl.pathname.startsWith('/api/')
  if (isApi && (request.method === 'GET' || request.method === 'HEAD')) {
    return NextResponse.next({ request })
  }

  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(toSet) {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          toSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Refresh session cookies on every request
  const { data: { user } } = await supabase.auth.getUser()

  // Lock non-GET API routes (writes) to the owner's account only
  const isApiWrite =
    request.nextUrl.pathname.startsWith('/api/') &&
    request.method !== 'GET' &&
    request.method !== 'HEAD' &&
    !PUBLIC_WRITE_PATHS.some(p => request.nextUrl.pathname.startsWith(p))

  if (isApiWrite && !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (isApiWrite && !isOwner(user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  return response
}

// Public pages are cached and identical for everyone, so middleware runs only
// where a session matters: API writes, owner-only pages, and sign-in/out.
// Running it on every page added a Supabase round-trip to every view.
// The browser Supabase client refreshes its own session token on public pages.
export const config = {
  matcher: [
    '/api/:path*',
    '/admin/:path*',
    '/add/:path*',
    '/location/:path*',
    '/chefs/new',
    '/login',
    '/auth/:path*',
  ],
}
