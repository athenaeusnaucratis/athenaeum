import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { readConfirm } from '@/lib/auth-link.mjs'

export const dynamic = 'force-dynamic'

// The link in the password-reset email lands here. The Reset Password email
// template must point at
//   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/account/password
// A token link works on any device; a ?code= link (Supabase's default) works
// only in the browser that asked for it. Either one signs the owner in and goes
// on to the new-password page. What is accepted: lib/auth-link.mjs.
export async function GET(request) {
  const link = readConfirm(request.url)
  if (link.kind === 'bad') redirect('/login?link=invalid')

  const supabase = await createSupabaseServerClient()
  const { error } = link.kind === 'otp'
    ? await supabase.auth.verifyOtp({ type: link.type, token_hash: link.tokenHash })
    : await supabase.auth.exchangeCodeForSession(link.code)

  if (error) redirect('/login?link=expired')
  redirect(link.next)
}
