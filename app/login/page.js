'use client'

import { useState, useSyncExternalStore, useId, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createSupabaseBrowserClient } from '@/lib/supabase-browser'
import AuthCard from '@/app/components/AuthCard'
import MfaCode, { codeIsDue } from '@/app/components/MfaCode'

// Messages for /login?link=… set by app/auth/confirm/route.js.
const LINK_MESSAGES = {
  expired: 'That reset link has expired or was already used. Ask for a new one here.',
  invalid: 'That link is not a password-reset link. Ask for a new one here.',
}
const noSubscribe = () => () => {}

export default function LoginPage() {
  const uid = useId() // ties each label to its form control (htmlFor / id)
  const router = useRouter()
  const supabase = createSupabaseBrowserClient()
  // ?link= from /auth/confirm. Read from the address bar without useSearchParams,
  // which would need a Suspense boundary; on the server it reads as no message.
  const linkMessage = LINK_MESSAGES[useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(window.location.search).get('link'),
    () => null,
  )] ?? null
  const [chosenMode, setMode] = useState(null) // null until the user picks: 'signin' | 'forgot' | 'code'
  const mode = chosenMode ?? (linkMessage ? 'forgot' : 'signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [ownError, setError] = useState(null)
  const error = ownError ?? (chosenMode === null ? linkMessage : null)
  const [note, setNote] = useState(null)

  function switchMode(next) {
    setMode(next)
    setError(null)
    setNote(null)
  }

  // Already signed in with the password but not yet with the code (sent here
  // after a refused write, or a reset link): go straight to the code step.
  useEffect(() => {
    let active = true
    codeIsDue(supabase).then(due => { if (active && due) setMode('code') })
    return () => { active = false }
  }, [supabase])

  function signedIn() {
    router.push('/')
    router.refresh()
  }

  async function cancelCode() {
    await supabase.auth.signOut()
    switchMode('signin')
  }

  // Sign-in only. There is one account, the owner's; new sign-ups are turned
  // off in Supabase and the site no longer offers them.
  async function handleSignIn(e) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setError(error.message)
    } else if (await codeIsDue(supabase)) {
      // An authenticator is set up: the password alone does not open owner writes.
      setPassword('')
      setMode('code')
    } else {
      signedIn()
    }
    setLoading(false)
  }

  // Sends the reset email. The link in it goes to /auth/confirm, then to
  // /account/password. The same message is shown whether or not the address
  // has an account.
  async function handleForgot(e) {
    e.preventDefault()
    setMode('forgot') // the ?link= message is replaced by this request's outcome
    setLoading(true)
    setError(null)
    setNote(null)

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/confirm?next=/account/password`,
    })
    if (error) {
      setError(error.message)
    } else {
      setNote('If that address has an account, a reset link is on its way. It can be used once.')
    }
    setLoading(false)
  }

  const emailField = (
    <div className="login-field">
      <label htmlFor={`${uid}-email`}>Email</label>
      <input
        id={`${uid}-email`}
        type="email"
        value={email}
        onChange={e => setEmail(e.target.value)}
        required
        autoComplete="email"
      />
    </div>
  )

  if (mode === 'code') {
    return (
      <AuthCard tagline="Sign in">
        <MfaCode supabase={supabase} onVerified={signedIn} onCancel={cancelCode} />
      </AuthCard>
    )
  }

  if (mode === 'forgot') {
    return (
      <AuthCard tagline="Reset password">
        <form onSubmit={handleForgot}>
          {emailField}
          <button type="submit" className="login-btn" disabled={loading}>
            {loading ? '…' : 'Send reset link'}
          </button>
        </form>

        {error && <div className="login-error" role="alert">{error}</div>}
        {note && <div className="login-note" role="status">{note}</div>}
        <button type="button" className="login-link" onClick={() => switchMode('signin')}>
          Back to sign in
        </button>
      </AuthCard>
    )
  }

  return (
    <AuthCard tagline="Sign in">
      <form onSubmit={handleSignIn}>
        {emailField}
        <div className="login-field">
          <label htmlFor={`${uid}-password`}>Password</label>
          <input
            id={`${uid}-password`}
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            minLength={6}
          />
        </div>

        <button type="submit" className="login-btn" disabled={loading}>
          {loading ? '…' : 'Sign In'}
        </button>
      </form>

      {error && <div className="login-error" role="alert">{error}</div>}
      <button type="button" className="login-link" onClick={() => switchMode('forgot')}>
        Forgot password?
      </button>
    </AuthCard>
  )
}
