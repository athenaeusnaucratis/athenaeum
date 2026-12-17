'use client'

import { useState, useEffect, useId, useCallback } from 'react'
import Link from 'next/link'
import { createSupabaseBrowserClient } from '@/lib/supabase-browser'
import AuthCard from '@/app/components/AuthCard'
import MfaCode, { codeIsDue } from '@/app/components/MfaCode'

// Two-step sign-in: set up an authenticator app (TOTP) for the owner's account.
// Once one is verified, owner writes and owner-only pages need the 6-digit code
// at sign-in as well as the password (lib/write-gate.mjs).
// Lost phone: the factor can be removed in the Supabase dashboard
// (Authentication → Users → the owner → MFA factors), then set up again here.
export default function SecurityPage() {
  const uid = useId()
  const supabase = createSupabaseBrowserClient()
  // checking | signedout | code | off | enrolling | on
  const [status, setStatus] = useState('checking')
  const [enroll, setEnroll] = useState(null) // { id, qr, secret }
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const readStatus = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return 'signedout'
    if (await codeIsDue(supabase)) return 'code'
    const { data } = await supabase.auth.mfa.listFactors()
    return data?.all?.some(f => f.factor_type === 'totp' && f.status === 'verified') ? 'on' : 'off'
  }, [supabase])

  const refresh = () => readStatus().then(setStatus)

  useEffect(() => {
    let active = true
    readStatus().then(s => { if (active) setStatus(s) })
    return () => { active = false }
  }, [readStatus])

  async function start() {
    setError(null)
    setLoading(true)
    // A set-up that was started and not finished leaves an unverified factor;
    // remove it first, or Supabase refuses a second one with the same name.
    const { data: list } = await supabase.auth.mfa.listFactors()
    for (const f of list?.all ?? []) {
      if (f.factor_type === 'totp' && f.status !== 'verified') await supabase.auth.mfa.unenroll({ factorId: f.id })
    }
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Authenticator app' })
    setLoading(false)
    if (error) return setError(error.message)
    setEnroll({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret })
    setCode('')
    setStatus('enrolling')
  }

  async function confirm(e) {
    e.preventDefault()
    setError(null)
    const digits = code.replace(/\s+/g, '')
    if (!/^\d{6}$/.test(digits)) return setError('Enter the 6 digits shown in your authenticator app.')
    setLoading(true)
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: enroll.id, code: digits })
    setLoading(false)
    if (error) return setError(error.code === 'mfa_verification_failed' ? 'That code is wrong or has expired. Try the current one.' : error.message)
    setEnroll(null)
    setStatus('on')
  }

  async function remove() {
    if (!window.confirm('Turn off two-step sign-in? The password alone will open owner writes again.')) return
    setError(null)
    setLoading(true)
    const { data: list } = await supabase.auth.mfa.listFactors()
    for (const f of list?.all ?? []) {
      if (f.factor_type !== 'totp') continue
      const { error } = await supabase.auth.mfa.unenroll({ factorId: f.id })
      if (error) { setLoading(false); return setError(error.message) }
    }
    setLoading(false)
    refresh()
  }

  const tagline = 'Two-step sign-in'

  if (status === 'checking') return <AuthCard tagline={tagline}><div className="login-note">…</div></AuthCard>

  if (status === 'signedout') {
    return (
      <AuthCard tagline={tagline}>
        <div className="login-note">Sign in first.</div>
        <Link href="/login" className="login-link">Sign in</Link>
      </AuthCard>
    )
  }

  if (status === 'code') {
    return <AuthCard tagline={tagline}><MfaCode supabase={supabase} onVerified={refresh} /></AuthCard>
  }

  if (status === 'enrolling' && enroll) {
    return (
      <AuthCard tagline={tagline}>
        <div className="login-note">
          Scan this with an authenticator app (Google Authenticator, 1Password, Authy and the like),
          then enter the code it shows.
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- a data: URL from Supabase */}
        <img src={enroll.qr} alt="QR code for the authenticator app" width={200} height={200}
          style={{ display: 'block', margin: '1.2rem auto', background: '#fff', padding: '8px' }} />
        <div className="login-note" style={{ overflowWrap: 'anywhere' }}>
          Or type this key into the app: <code>{enroll.secret}</code>
        </div>
        <form onSubmit={confirm} style={{ marginTop: '1.2rem' }}>
          <div className="login-field">
            <label htmlFor={`${uid}-code`}>Code from the app</label>
            <input id={`${uid}-code`} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*"
              maxLength={7} value={code} onChange={e => setCode(e.target.value)} required autoFocus />
          </div>
          <button type="submit" className="login-btn" disabled={loading}>{loading ? '…' : 'Turn on'}</button>
        </form>
        {error && <div className="login-error" role="alert">{error}</div>}
        <button type="button" className="login-link" onClick={refresh}>Cancel</button>
      </AuthCard>
    )
  }

  return (
    <AuthCard tagline={tagline}>
      {status === 'on' ? (
        <>
          <div className="login-note" role="status">
            On. Signing in asks for the code from your authenticator app after the password.
          </div>
          <button type="button" className="login-link" onClick={remove} disabled={loading}>Turn off</button>
        </>
      ) : (
        <>
          <div className="login-note">
            Off. Anyone with the password can sign in and change the catalogue. With an
            authenticator app, signing in also needs the 6-digit code from your phone.
          </div>
          <button type="button" className="login-btn" onClick={start} disabled={loading}>
            {loading ? '…' : 'Set up an authenticator app'}
          </button>
        </>
      )}
      {error && <div className="login-error" role="alert">{error}</div>}
      <Link href="/admin" className="login-link">Back to Admin</Link>
    </AuthCard>
  )
}
