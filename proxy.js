import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import { writeGate, needsSession, hasVerifiedFactor } from '@/lib/write-gate.mjs'

// No cron exemption: the only scheduled job (vercel.json) calls GET /api/ping,
// a public read that returns below before any session check.

export async function proxy(request) {
  // Public API reads need no session check. Skip the Supabase round-trip for them.
  // Owner-only reads (lib/write-gate.mjs OWNER_ONLY_READ_PATHS) fall through.
  const isApi = request.nextUrl.pathname.startsWith('/api/')
  if (isApi && !needsSession({ method: request.method, pathname: request.nextUrl.pathname })) {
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

  // The session's assurance level: aal2 once the authenticator code was given.
  // Read only when it matters (the owner has a verified factor); getUser above
  // has already checked the token it comes from.
  let aal = null
  if (hasVerifiedFactor(user)) {
    const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    aal = data?.currentLevel ?? null
  }

  // API writes and owner-only reads: the owner's account only (lib/write-gate.mjs)
  const refused = writeGate({ method: request.method, pathname: request.nextUrl.pathname, user, aal })
  if (refused === 401) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (refused === 403) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  if (refused === 'aal2') {
    return NextResponse.json(
      { error: 'This needs your authenticator code. Sign in again to enter it.', code: 'mfa_required' },
      { status: 403 })
  }

  return response
}

// Public pages are cached and identical for everyone, so the proxy runs only
// where a session matters: API writes, owner-only pages, and sign-in/out.
// Running it on every page added a Supabase round-trip to every view.
// (Next 16 renamed middleware to proxy; the proxy always runs on Node.js.)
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
