'use client'

import { useIsOwner } from '@/lib/use-owner'

// Renders children only when the owner is signed in (checked in the browser).
// Optional `fallback` renders for everyone else.
export default function OwnerOnly({ children, fallback = null }) {
  const isOwner = useIsOwner()
  return isOwner ? children : fallback
}
