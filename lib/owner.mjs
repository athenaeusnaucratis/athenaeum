// Is this signed-in user the owner? Only one account may write: the one whose
// Supabase user id is in OWNER_USER_ID. A missing or blank OWNER_USER_ID means
// nobody is the owner, so every write is refused rather than allowed.
// Cases: lib/owner.test.mjs
export function isOwner(user, ownerId = process.env.OWNER_USER_ID) {
  if (typeof ownerId !== 'string') return false
  const want = ownerId.trim()
  if (!want) return false
  if (!user || typeof user !== 'object') return false
  return typeof user.id === 'string' && user.id === want
}
