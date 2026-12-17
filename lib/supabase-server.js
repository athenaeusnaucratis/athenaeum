import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { ownerCheck, hasVerifiedFactor } from './write-gate.mjs'

export async function createSupabaseServerClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(toSet) {
          try {
            toSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options)
            })
          } catch {
            // ignore — called from a Server Component (read-only context)
          }
        },
      },
    }
  )
}

export async function getSession() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

// May this request see owner-only data? null when yes; otherwise 401 (signed
// out), 403 (another account) or 'aal2' (the owner, but the authenticator code
// was not given this session). The rule is lib/write-gate.mjs ownerCheck.
export async function ownerAccess() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  let aal = null
  if (hasVerifiedFactor(user)) {
    const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    aal = data?.currentLevel ?? null
  }
  return ownerCheck({ user, aal })
}

// The JSON answer an owner-only API route gives when ownerAccess() is not null.
export function ownerRefusal(refused) {
  if (refused === 401) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  if (refused === 'aal2') {
    return Response.json(
      { error: 'This needs your authenticator code. Sign in again to enter it.', code: 'mfa_required' },
      { status: 403 })
  }
  return Response.json({ error: 'Forbidden' }, { status: 403 })
}
