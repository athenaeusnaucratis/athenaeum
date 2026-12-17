'use client'

import { useState, useEffect, useId } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createSupabaseBrowserClient } from '@/lib/supabase-browser'
import AuthCard from '@/app/components/AuthCard'
import MfaCode, { codeIsDue } from '@/app/components/MfaCode'

const MIN_LENGTH = 8

// Set a new password. Reached from the reset email (via /auth/confirm, which
// signs the owner in) or directly while signed in. Supabase checks the new
// password against known leaks and shows its reason here if it refuses one.
export default function NewPasswordPage() {
  const uid = useId()
  const router = useRouter()
  const supabase = createSupabaseBrowserClient()
  const [status, setStatus] = useState('checking') // checking | signedout | code | ready | done
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  // With an authenticator set up, the code comes first: Supabase may refuse a
  // password change from a session that has only the reset link (insufficient_aal).
  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data?.user) return setStatus('signedout')
      setStatus(await codeIsDue(supabase) ? 'code' : 'ready')
    })
  }, [supabase])

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    if (password.length < MIN_LENGTH) return setError(`Use at least ${MIN_LENGTH} characters.`)
    if (password !== confirm) return setError('The two passwords do not match.')

    setLoading(true)
    const { error } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (error) return setError(error.message)
    setPassword('')
    setConfirm('')
    setStatus('done')
    router.refresh()
  }

  if (status === 'checking') {
    return <AuthCard tagline="New password"><div className="login-note">…</div></AuthCard>
  }

  if (status === 'code') {
    return (
      <AuthCard tagline="New password">
        <MfaCode supabase={supabase} onVerified={() => setStatus('ready')} />
      </AuthCard>
    )
  }

  if (status === 'signedout') {
    return (
      <AuthCard tagline="New password">
        <div className="login-note">
          This page needs the link from a reset email, and that link has expired or was not used.
        </div>
        <Link href="/login?link=expired" className="login-link">Ask for a new link</Link>
      </AuthCard>
    )
  }

  if (status === 'done') {
    return (
      <AuthCard tagline="New password">
        <div className="login-note" role="status">Your password is changed, and you are signed in.</div>
        <Link href="/" className="login-link">Go to the library</Link>
      </AuthCard>
    )
  }

  return (
    <AuthCard tagline="New password">
      <form onSubmit={handleSubmit}>
        <div className="login-field">
          <label htmlFor={`${uid}-new`}>New password</label>
          <input
            id={`${uid}-new`}
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            autoComplete="new-password"
            minLength={MIN_LENGTH}
          />
        </div>
        <div className="login-field">
          <label htmlFor={`${uid}-again`}>Again</label>
          <input
            id={`${uid}-again`}
            type="password"
            value={confirm}
            onChange={e => setConfirm(e.target.value)}
            required
            autoComplete="new-password"
            minLength={MIN_LENGTH}
          />
        </div>
        <button type="submit" className="login-btn" disabled={loading}>
          {loading ? '…' : 'Save password'}
        </button>
      </form>
      {error && <div className="login-error" role="alert">{error}</div>}
    </AuthCard>
  )
}
