'use client'

import { useEffect, useState } from 'react'
import { createSupabaseBrowserClient } from './supabase-browser'

// Client-side "is the owner signed in?" check.
//
// Pages are cached and identical for every visitor, so the server no longer
// decides who sees edit controls. This hook reads the session from the
// browser's own Supabase cookie after the page arrives. It is cosmetic only:
// every write is still refused by middleware.js unless the request carries a
// valid session.
//
// Starts false on both server and first client render, so there is no
// hydration mismatch; owner controls appear a moment after load.

let client
function getClient() {
  if (!client) client = createSupabaseBrowserClient()
  return client
}

export function useIsOwner() {
  const [isOwner, setIsOwner] = useState(false)

  useEffect(() => {
    const supabase = getClient()
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (active) setIsOwner(!!data.session)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setIsOwner(!!session)
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])

  return isOwner
}
