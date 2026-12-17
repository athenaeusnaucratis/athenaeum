'use client'

import { useState, useId } from 'react'

// The second sign-in step: the 6-digit code from the owner's authenticator app.
// Used by the sign-in page and the new-password page. On success the session
// is raised to aal2 (password and code), which lib/write-gate.mjs requires once
// an authenticator is set up.
export default function MfaCode({ supabase, onVerified, onCancel }) {
  const uid = useId()
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    const digits = code.replace(/\s+/g, '')
    if (!/^\d{6}$/.test(digits)) return setError('Enter the 6 digits shown in your authenticator app.')
    setLoading(true)
    const { data: factors, error: listError } = await supabase.auth.mfa.listFactors()
    const factor = factors?.totp?.find(f => f.status === 'verified')
    if (listError || !factor) {
      setLoading(false)
      return setError(listError?.message ?? 'No authenticator app is set up for this account.')
    }
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: digits })
    setLoading(false)
    if (error) return setError(error.code === 'mfa_verification_failed' ? 'That code is wrong or has expired. Try the current one.' : error.message)
    onVerified()
  }

  return (
    <>
      <form onSubmit={handleSubmit}>
        <div className="login-field">
          <label htmlFor={`${uid}-code`}>Code from your authenticator app</label>
          <input
            id={`${uid}-code`}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]*"
            maxLength={7}
            value={code}
            onChange={e => setCode(e.target.value)}
            required
            autoFocus
          />
        </div>
        <button type="submit" className="login-btn" disabled={loading}>
          {loading ? '…' : 'Continue'}
        </button>
      </form>
      {error && <div className="login-error" role="alert">{error}</div>}
      {onCancel && (
        <button type="button" className="login-link" onClick={onCancel}>Sign out</button>
      )}
    </>
  )
}

// Does this session still owe the code? (password given, authenticator set up)
export async function codeIsDue(supabase) {
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  return data?.currentLevel === 'aal1' && data?.nextLevel === 'aal2'
}
